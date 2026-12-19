import { useEffect, useMemo, useRef, useState } from 'react'
import type { Dispatch, ReactNode, SetStateAction } from 'react'
import { Chess } from 'chess.js'
import { api, ApiError, formatCount } from '../api'
import { courseLink, lessonLink } from '../types'
import type { Appearance, ChapterSummary, CourseSummary, CourseDetails, LessonDetails, LessonProgress, Page } from '../types'
import Chessboard from '../components/Chessboard'
import Icon from '../components/Icon'
import Coach from '../components/Coach'
import { useMoveSound } from '../useMoveSound'

const initialFen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"

export default function Workspace({page, appearance, onAppearanceChange, onSettings, onSessionExpired, header}: {page: Page, appearance: Appearance, onAppearanceChange: Dispatch<SetStateAction<Appearance>>, onSettings: () => void, onSessionExpired: () => void, header?: ReactNode})
{
    const playMoveSound = useMoveSound()
    const [courses, setCourses] = useState<CourseSummary[]>([])
    const [course, setCourse] = useState<CourseDetails | null>(null)
    const [lesson, setLesson] = useState<LessonDetails | null>(null)
    const [tab, setTab] = useState<"courses" | "lesson">(page.name === "lesson" ? "lesson" : "courses")
    const [query, setQuery] = useState("")
    const [index, setIndex] = useState(0)
    const [furthestIndex, setFurthestIndex] = useState(0)
    const [loadingCourses, setLoadingCourses] = useState(true)
    const [loadingCourseDetail, setLoadingCourseDetail] = useState(false)
    const [loadingLesson, setLoadingLesson] = useState(false)
    const [courseError, setCourseError] = useState("")
    const [lessonError, setLessonError] = useState("")
    const [moveMessage, setMoveMessage] = useState("")
    const [hintShown, setHintShown] = useState(false)
    const [mode, setMode] = useState<"learn" | "review" | "fix">("learn")
    const [hinted, setHinted] = useState<number[]>([])
    const [pendingReply, setPendingReply] = useState<{lessonId: string, afterIndex: number} | null>(null)
    const replyTimer = useRef<number | null>(null)
    const [attempt, setAttempt] = useState(0)
    const [progress, setProgress] = useState<LessonProgress[]>([])
    const [progressError, setProgressError] = useState("")
    const [savingProgress, setSavingProgress] = useState(false)
    const savingLessons = useRef(new Set<string>())
    const courseId = page.name === "courses" ? "" : page.courseId
    const lessonId = page.name === "lesson" ? page.lessonId : ""

    useEffect(() => {
        const controller = new AbortController()
        function loadProgress()
        {
            api<LessonProgress[]>("/progress", {signal: controller.signal})
                .then(result => {setProgress(current => [...result, ...current.filter(item => !result.some(saved => saved.courseId === item.courseId && saved.lessonId === item.lessonId))]); setProgressError("")})
                .catch(err => {
                    if (controller.signal.aborted) return
                    if (err instanceof ApiError && err.status === 401) onSessionExpired()
                    else setProgressError("Nie udało się odczytać postępu. Spróbuj ponownie.")
                })
        }
        loadProgress()
        window.addEventListener("focus", loadProgress)
        return () => {controller.abort(); window.removeEventListener("focus", loadProgress)}
    }, [attempt, onSessionExpired])

    function isCompleted(courseId: string, lessonId: string)
    {
        return progress.some(item => item.courseId === courseId && item.lessonId === lessonId)
    }

    function chaptersPercent(chapterIds: string[])
    {
        const lessons = course?.chapters.filter(item => chapterIds.includes(item.id)).flatMap(item => item.lessons) ?? []
        const done = lessons.filter(item => isCompleted(courseId, item.id)).length
        return lessons.length ? Math.floor(done / lessons.length * 100) : 0
    }

    function showProgress(chapterIds: string[], completedLabel: string)
    {
        const percent = chaptersPercent(chapterIds)
        if (percent === 100) return <span className="lesson-completed" title={completedLabel} aria-label={completedLabel}><Icon name="check" size={16} /></span>
        return percent > 0 && <span className="chapter-progress" style={{background: `conic-gradient(#6ee7a0 ${percent}%, #3f444e 0)`}} aria-label={`Ukończono ${percent}%`}><span>{percent}%</span></span>
    }

    function cancelReply()
    {
        if (replyTimer.current !== null) window.clearTimeout(replyTimer.current)
        replyTimer.current = null
        setPendingReply(null)
    }

    function startLesson(item: LessonDetails)
    {
        setIndex(0)
        setFurthestIndex(0)
        const firstMove = item.nodes[item.mainline[0]]
        if (firstMove && firstMove.color !== item.trainingSide) setPendingReply({lessonId: item.id, afterIndex: 0})
    }

    function startReview()
    {
        if (!lesson) return
        cancelReply()
        setHintShown(false)
        setMoveMessage("")
        setHinted([])
        setMode("review")
        startLesson(lesson)
    }

    function startFix()
    {
        const positions = [...hinted].sort((a, b) => a - b)
        setHintShown(false)
        setMoveMessage("")
        setHinted(positions)
        setMode("fix")
        setIndex(positions[0])
    }

    useEffect(() => {
        const controller = new AbortController()
        setLoadingCourses(true)
        setCourseError("")
        api<CourseSummary[]>("/courses", {signal: controller.signal})
            .then(setCourses)
            .catch(err => {
                if (controller.signal.aborted) return
                if (err instanceof ApiError && err.status === 401) onSessionExpired()
                else setCourseError(err.message)
            })
            .finally(() => { if (!controller.signal.aborted) setLoadingCourses(false) })
        return () => controller.abort()
    }, [attempt, onSessionExpired])

    useEffect(() => {
        setQuery("")
        if (!courseId) { setCourse(null); setLoadingCourseDetail(false); return }
        const controller = new AbortController()
        setLoadingCourseDetail(true)
        setCourseError("")
        api<CourseDetails>(`/courses/${encodeURIComponent(courseId)}`, {signal: controller.signal})
            .then(setCourse)
            .catch(err => {
                if (controller.signal.aborted) return
                if (err instanceof ApiError && err.status === 401) onSessionExpired()
                else setCourseError(err.message)
            })
            .finally(() => { if (!controller.signal.aborted) setLoadingCourseDetail(false) })
        return () => controller.abort()
    }, [courseId, attempt, onSessionExpired])

    useEffect(() => { setTab(lessonId ? "lesson" : "courses") }, [courseId, lessonId])

    useEffect(() => {
        cancelReply()
        setHintShown(false)
        setMode("learn")
        setHinted([])
        if (!lessonId) { setLoadingLesson(false); setLessonError(""); return }
        const controller = new AbortController()
        setLoadingLesson(true)
        setLessonError("")
        setMoveMessage("")
        setTab("lesson")
        api<LessonDetails>(`/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}`, {signal: controller.signal})
            .then(result => {
                setLesson(result)
                onAppearanceChange(current => ({...current, flipped: result.trainingSide === "black"}))
                startLesson(result)
            })
            .catch(err => {
                if (controller.signal.aborted) return
                if (err instanceof ApiError && err.status === 401) onSessionExpired()
                else setLessonError(err.message)
            })
            .finally(() => { if (!controller.signal.aborted) setLoadingLesson(false) })
        return () => controller.abort()
    }, [courseId, lessonId, attempt, onSessionExpired, onAppearanceChange])

    const timeline = useMemo(() => {
        const positions: {fen: string, from?: string, to?: string, piece?: string}[] = [{fen: lesson?.initialFen ?? initialFen}]
        if (!lesson) return {positions, error: ""}
        try
        {
            const game = new Chess(lesson.initialFen)
            for (const id of lesson.mainline)
            {
                const move = game.move(lesson.nodes[id].san!)
                positions.push({fen: game.fen(), from: move.from, to: move.to, piece: move.piece})
            }
            return {positions, error: ""}
        }
        catch
        {
            return {positions, error: "Nie można odtworzyć jednego z ruchów tej lekcji."}
        }
    }, [lesson])

    const safeIndex = Math.min(index, timeline.positions.length - 1)
    const historyLimit = Math.min(furthestIndex, timeline.positions.length - 1)
    const position = timeline.positions[safeIndex]
    const nodeIds = lesson ? [lesson.startNodeId, ...lesson.mainline] : []
    const node = lesson?.nodes[nodeIds[safeIndex]]
    const nextNode = lesson?.nodes[nodeIds[safeIndex + 1]]
    const previousNode = lesson?.nodes[nodeIds[safeIndex - 1]]
    const explanationNodes = node && previousNode?.color === lesson?.trainingSide && node.color !== lesson?.trainingSide ? [previousNode, node] : node ? [node] : []
    const comments = explanationNodes.flatMap(item => item.commentIds.map(id => ({id, node: item, comment: lesson!.comments[id]})))
    const activeLesson = Boolean(lesson && lesson.id === lessonId && lesson.courseId === courseId && !loadingLesson && !lessonError && !timeline.error)
    const waitingForReply = Boolean(activeLesson && pendingReply?.lessonId === lesson?.id && pendingReply?.afterIndex === safeIndex)
    const canPlay = Boolean(activeLesson && nextNode?.color === lesson?.trainingSide && !waitingForReply)
    const variantFinished = Boolean(activeLesson && lesson && safeIndex === lesson.mainline.length && !waitingForReply)
    const lessonFinished = mode === "learn" && variantFinished
    const reviewFinished = activeLesson && hinted.length === 0 && (mode === "fix" || mode === "review" && variantFinished)
    const canReview = Boolean(lesson?.mainline.some(id => lesson.nodes[id].color === lesson.trainingSide))
    const reviewAvailable = Boolean(activeLesson && lesson && mode === "learn" && canReview && !variantFinished && isCompleted(lesson.courseId, lesson.id))
    const navigationLocked = loadingLesson || mode === "fix"
    const expectedMove = timeline.positions[safeIndex + 1]
    const hintMove = hintShown && canPlay && expectedMove?.from && expectedMove.to ? {from: expectedMove.from, to: expectedMove.to} : undefined
    const pieceHints: Record<string, string> = {p: "pionkiem", n: "skoczkiem", b: "gońcem", r: "wieżą", q: "hetmanem", k: "królem"}
    const hintText = hintMove ? `Zagraj ${pieceHints[expectedMove.piece ?? ""] ?? "figurą"} z ${hintMove.from} na ${hintMove.to}. Ruch z kursu: ${nextNode!.moveNumber}${nextNode!.color === "white" ? "." : "..."} ${nextNode!.san}.` : ""
    const search = query.trim().toLocaleLowerCase("pl")
    const loadingLibrary = courseId ? loadingCourseDetail : loadingCourses
    const filteredCourses = courses.filter(item => item.title.toLocaleLowerCase("pl").includes(search))
    const chapters = course?.chapters.map(chapter => ({...chapter, lessons: chapter.title.toLocaleLowerCase("pl").includes(search) ? chapter.lessons : chapter.lessons.filter(item => item.title.toLocaleLowerCase("pl").includes(search))})).filter(chapter => chapter.lessons.length) ?? []

    function showChapter(chapter: ChapterSummary)
    {
        return <details key={chapter.id} open={search ? true : chapter.kind === "introduction" || chapter.kind === "quickstart" ? true : undefined}>
            <summary><span>{chapter.title}</span>{showProgress([chapter.id], "Sekcja ukończona")}<small>{chapter.lessons.length}</small><Icon name="next" size={14} /></summary>
            <div className="lesson-list">{chapter.lessons.map(item => <a href={lessonLink(courseId, item.id)} key={item.id} className={lesson?.id === item.id ? "current" : ""}><span className="lesson-order">{String(item.order).padStart(2, "0")}</span><span>{item.title}</span>{isCompleted(courseId, item.id) && <span className="lesson-completed" title="Lekcja ukończona" aria-label="Lekcja ukończona"><Icon name="check" size={16} /></span>}<Icon name="next" size={14} /></a>)}</div>
        </details>
    }


    async function finishLesson()
    {
        if (!lesson || !lessonFinished) return
        const currentHash = window.location.hash
        const key = JSON.stringify([lesson.courseId, lesson.id])
        if (savingLessons.current.has(key)) return
        savingLessons.current.add(key)
        setSavingProgress(true)
        setProgressError("")
        try
        {
            const result = await api<LessonProgress>(`/progress/${encodeURIComponent(lesson.courseId)}/${encodeURIComponent(lesson.id)}`, {method: "POST"})
            setProgress(current => [...current.filter(item => item.courseId !== result.courseId || item.lessonId !== result.lessonId), result])
            if (window.location.hash !== currentHash) return
            if (canReview) startReview()
            else window.location.hash = courseLink(lesson.courseId)
        }
        catch (err)
        {
            if (err instanceof ApiError && err.status === 401) onSessionExpired()
            else setProgressError("Nie udało się zapisać ukończenia lekcji.")
        }
        finally {savingLessons.current.delete(key); setSavingProgress(savingLessons.current.size > 0)}
    }

    function goTo(next: number)
    {
        cancelReply()
        setHintShown(false)
        setIndex(Math.max(0, Math.min(historyLimit, next)))
        setMoveMessage("")
    }

    function playMove(from: string, to: string)
    {
        if (!canPlay || !lesson) return
        const expected = timeline.positions[safeIndex + 1]
        if (expected?.from === from && expected.to === to)
        {
            const nextIndex = safeIndex + 1
            cancelReply()
            setHintShown(false)
            setMoveMessage("")
            setIndex(nextIndex)
            setFurthestIndex(current => Math.max(current, nextIndex))
            playMoveSound()
            const reply = lesson.nodes[nodeIds[nextIndex + 1]]
            if (mode !== "fix" && reply && reply.color !== lesson.trainingSide) setPendingReply({lessonId: lesson.id, afterIndex: nextIndex})
        }
        else if (nextNode) setMoveMessage("To nie jest ruch z tego wariantu. Kliknij „Podpowiedź”, jeśli potrzebujesz pomocy.")
    }

    function showHint()
    {
        if (!canPlay) return
        const waitingPositions = mode === "fix" ? hinted.slice(1) : hinted
        if (mode !== "learn" && !waitingPositions.includes(safeIndex)) setHinted([...hinted, safeIndex])
        setHintShown(true)
        setMoveMessage("")
    }

    useEffect(() => {
        if (!pendingReply || !activeLesson || !lesson || pendingReply.lessonId !== lesson.id || pendingReply.afterIndex !== safeIndex || !nextNode || nextNode.color === lesson.trainingSide) return

        const timer = window.setTimeout(() => {
            if (replyTimer.current !== timer) return
            replyTimer.current = null
            playMoveSound()
            setIndex(current => current === pendingReply.afterIndex ? current + 1 : current)
            setFurthestIndex(current => Math.max(current, pendingReply.afterIndex + 1))
            setPendingReply(null)
            setHintShown(false)
            setMoveMessage("")
        }, 1000)

        replyTimer.current = timer
        return () => {
            window.clearTimeout(timer)
            if (replyTimer.current === timer) replyTimer.current = null
        }
    }, [pendingReply, activeLesson, lesson, safeIndex, nextNode, playMoveSound])

    useEffect(() => {
        if (mode !== "fix" || !activeLesson || safeIndex !== hinted[0] + 1) return
        const timer = window.setTimeout(() => {
            const left = hinted.slice(1)
            setHinted(left)
            if (left.length) setIndex(left[0])
        }, 1000)
        return () => window.clearTimeout(timer)
    }, [mode, activeLesson, hinted, safeIndex])

    useEffect(() => {
        function handleKey(event: KeyboardEvent)
        {
            if (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, dialog")) return
            if (event.key === "ArrowLeft" || event.key === "ArrowRight")
            {
                event.preventDefault()
                if (navigationLocked) return
                cancelReply()
                setHintShown(false)
                setIndex(current => Math.max(0, Math.min(historyLimit, current + (event.key === "ArrowLeft" ? -1 : 1))))
                setMoveMessage("")
            }
        }
        window.addEventListener("keydown", handleKey)
        return () => window.removeEventListener("keydown", handleKey)
    }, [historyLimit, navigationLocked])

    const coachActive = tab === "lesson" && activeLesson
    const modeMessage = reviewFinished ? "Brawo, powtórka zaliczona. Wszystkie ruchy zagrane samodzielnie."
        : mode === "fix" ? canPlay ? "Tu była podpowiedź. Teraz zagraj ten ruch samodzielnie." : "Dobrze!"
        : mode === "review" && variantFinished ? "Koniec wariantu. Teraz zagraj samodzielnie pozycje, w których była podpowiedź."
        : mode === "review" && canPlay ? "Powtórka. Zagraj ruch z pamięci. Jeśli utkniesz, weź podpowiedź i graj dalej." : ""
    const modeStatus = !coachActive || mode === "learn" ? "" : reviewFinished ? "Powtórka zaliczona" : mode === "fix" ? `Samodzielnie · zostało: ${new Set(hinted).size}` : "Powtórka"
    const coachStatus = modeStatus || (waitingForReply ? "Odpowiedź przeciwnika" : canPlay ? "Twój ruch" : coachActive && !nextNode ? "Lekcja zakończona" : "Debiuty ze zrozumieniem")
    const coachMessage = loadingLesson ? "Wczytuję Twoją lekcję…" : !coachActive ? "Wybierz kurs i lekcję. Przejdziemy przez debiut krok po kroku, a po ruchach poznasz ich znaczenie i plan dalszej gry." : moveMessage || (hintMove ? hintText : modeMessage ? modeMessage : waitingForReply ? "Teraz odpowiada przeciwnik. Za chwilę Twój kolejny ruch." : !nextNode ? "Ten wariant masz już za sobą. Możesz powtórzyć rozegrane ruchy albo wybrać kolejną lekcję." : canPlay ? "Twój ruch. Jeśli nie wiesz, jak zagrać, kliknij „Podpowiedź”." : "Cofnij się do swojego ruchu i zagraj go jeszcze raz, aby kontynuować.")

    const toolbarAction = lessonFinished ? {label: canReview ? "Ukończ lekcję i powtórz" : "Ukończ lekcję", run: () => void finishLesson()}
        : reviewFinished ? {label: "Zakończ powtórkę", run: () => {window.location.hash = courseLink(courseId)}}
        : mode === "review" && variantFinished ? {label: `Zagraj samodzielnie (${hinted.length})`, run: startFix} : null

    return <main className={`workspace ${lessonId && tab === "lesson" ? "training-workspace" : ""}`}>
        <div className="mobile-header">{header}{lessonId && <div className="mobile-lesson-exit"><a href={courseLink(courseId)} aria-label="Wróć do lekcji kursu"><Icon name="back" size={20} /><span>{lesson?.title ?? "Wróć do kursu"}</span></a>{isCompleted(courseId, lessonId) && <span className="lesson-completed" aria-label="Lekcja ukończona"><Icon name="check" size={16} /></span>}<span className="lesson-counter">{safeIndex} / {lesson?.moveCount ?? "—"}</span></div>}</div>
        <section className="board-section" aria-label="Nauka przy szachownicy">
            <h1 className="sr-only">{lesson ? "Trening debiutowy" : "Wybierz swój debiut"}</h1>
            <div className="board-stage">
                <Chessboard fen={position.fen} appearance={appearance} lastMove={position.from && position.to ? {from: position.from, to: position.to} : undefined} hintMove={hintMove} onMove={canPlay ? playMove : undefined} />
            </div>
        </section>
        <aside className="study-panel" aria-label="Kursy i trener">
            <div className="desktop-header">{header}</div>
            <Coach comments={coachActive && mode === "learn" ? comments : []} message={coachMessage} status={coachStatus} active={tab === "lesson"} appearance={appearance}>
                <div className="mobile-lesson-info">
                    {(lessonError || timeline.error) && <div role="alert"><p>{lessonError || timeline.error}</p><button className="text-button" onClick={() => setAttempt(current => current + 1)}>Spróbuj ponownie</button></div>}
                    {progressError && <div role="alert"><p>{progressError}</p><button className="text-button" onClick={() => lessonFinished ? void finishLesson() : setAttempt(current => current + 1)}>Spróbuj ponownie</button></div>}
                    {savingProgress && <p role="status">Zapisuję ukończenie…</p>}
                    {reviewAvailable && <button className="text-button" onClick={startReview}>Zacznij powtórkę</button>}
                </div>
            </Coach>
            <div className="panel-tabs">
                <button className={tab === "courses" ? "active" : ""} onClick={() => setTab("courses")} aria-pressed={tab === "courses"}><Icon name="book" size={17} />Kursy</button>
                <button className={tab === "lesson" ? "active" : ""} onClick={() => setTab("lesson")} aria-pressed={tab === "lesson"}>Trener{lesson && <span className="tab-dot" />}</button>
                <span>PL</span>
            </div>
            {progressError && <div className="progress-notice" role="alert">{progressError}<button className="text-button" onClick={() => lessonFinished ? void finishLesson() : setAttempt(current => current + 1)}>Spróbuj ponownie</button></div>}
            {tab === "courses" ? <div className="panel-content course-browser">
                <div className="panel-title">
                    {courseId ? <><a href="#/" className="back-link"><Icon name="back" size={15} /> Wszystkie kursy</a><h2>{course?.id === courseId ? course.title : "Program kursu"}</h2></> : <><h2>Wybierz kurs</h2><p>Otwórz kurs i znajdź swoją lekcję.</p></>}
                </div>
                <label className="search-field"><Icon name="search" size={17} /><span className="sr-only">{courseId ? "Szukaj lekcji" : "Szukaj kursu"}</span><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={courseId ? "Szukaj wariantu…" : "Szukaj kursu…"} /></label>
                {loadingLibrary && <p className="panel-message" role="status">Wczytuję kursy…</p>}
                {courseError && <div className="panel-error" role="alert"><p>{courseError}</p><button className="text-button" onClick={() => setAttempt(attempt + 1)}>Spróbuj ponownie</button></div>}
                {!loadingLibrary && !courseError && !courseId && <div className="course-list">
                    {filteredCourses.map(item => <a className="course-tile" href={courseLink(item.id)} key={item.id}>
                        <span className="course-art"><img src="/assets/app-icon.png" alt="" /></span>
                        <span className="course-tile-text"><span className="course-label">REPERTUAR {item.trainingSide === "white" ? "BIAŁYMI" : "CZARNYMI"}</span><strong>{item.title}</strong><span>{formatCount(item.chapterCount, ["sekcja", "sekcje", "sekcji"])}<span className="separator">·</span>{formatCount(item.lessonCount, ["lekcja", "lekcje", "lekcji"])}</span></span>
                        <Icon name="next" size={17} />
                    </a>)}
                    {filteredCourses.length === 0 && <p className="panel-message">Brak pasujących kursów.</p>}
                </div>}
                {!loadingLibrary && !courseError && course?.id === courseId && <div className="chapter-list">
                    {course.subcourses ? course.subcourses.map(subcourse => {
                        const subcourseChapters = chapters.filter(chapter => subcourse.chapterIds.includes(chapter.id))
                        const current = lesson?.courseId === courseId && subcourse.chapterIds.includes(lesson.chapterId)
                        return subcourseChapters.length > 0 && <details className="subcourse" key={subcourse.id} open={search || current ? true : undefined}>
                            <summary><span>{subcourse.title}</span>{showProgress(subcourse.chapterIds, "Podkurs ukończony")}<small>{formatCount(subcourseChapters.length, ["sekcja", "sekcje", "sekcji"])}</small><Icon name="next" size={14} /></summary>
                            <div className="chapter-list">{subcourseChapters.map(showChapter)}</div>
                        </details>
                    }) : chapters.map(showChapter)}
                    {chapters.length === 0 && <p className="panel-message">Brak pasujących lekcji.</p>}
                </div>}
            </div> : <div className="panel-content lesson-content">
                {loadingLesson && <p className="panel-message" role="status">Wczytuję lekcję…</p>}
                {(lessonError || timeline.error) && <div className="panel-error" role="alert"><p>{lessonError || timeline.error}</p><button className="text-button" onClick={() => setAttempt(attempt + 1)}>Spróbuj ponownie</button></div>}
                {!loadingLesson && !lessonError && lesson ? <>
                    <div className="lesson-summary"><div><span className="eyebrow">LEKCJA {lesson.order} · {lesson.trainingSide === "white" ? "BIAŁYMI" : "CZARNYMI"}</span><h2>{lesson.courseTitle}</h2></div><span className="lesson-counter">{safeIndex}<span> / {lesson.moveCount}</span></span></div>
                    <progress className="lesson-progress" value={safeIndex} max={lesson.moveCount || 1} aria-label="Postęp lekcji" />
                    {isCompleted(lesson.courseId, lesson.id) && <p className="completion-message" role="status"><Icon name="check" size={18} /> Lekcja ukończona</p>}
                    {savingProgress && <p className="reply-status" role="status">Zapisuję ukończenie…</p>}
                    <a className="back-link" href={courseLink(lesson.courseId)} onClick={() => setTab("courses")}><Icon name="back" size={15} /> Wybierz inną lekcję</a>
                    <div className="hint-controls">
                        <button className="primary-button hint-button" onClick={showHint} disabled={!canPlay} aria-expanded={Boolean(hintMove)} aria-controls="move-hint">Podpowiedź<Icon name="hint" size={18} /></button>
                        {reviewAvailable && <button className="secondary-button review-button" onClick={startReview}>Zacznij powtórkę</button>}
                        {hintMove && <p id="move-hint" className="hint-text" role="status">{hintText}</p>}
                        {waitingForReply && <p className="reply-status" role="status">Przeciwnik odpowiada po 1 sekundzie…</p>}
                    </div>
                </> : !loadingLesson && !lessonError && <div className="empty-lesson"><h2>Wybierz lekcję</h2><p>Twój trener jest gotowy. Otwórz kurs i zacznij.</p><button className="secondary-button" onClick={() => setTab("courses")}>Przeglądaj kursy</button></div>}
            </div>}
            <div className="board-toolbar">
                {toolbarAction ? <button className="lesson-finish-button" onClick={toolbarAction.run} disabled={savingProgress} aria-busy={savingProgress}><span className="finish-check" aria-hidden="true"><Icon name="check" size={19} /></span><span>{savingProgress ? "Zapisuję…" : toolbarAction.label}</span><Icon name="arrow" size={19} /></button> : <><div className="board-tools">
                    <button className="icon-button" onClick={() => onAppearanceChange({...appearance, flipped: !appearance.flipped})} aria-label="Obróć szachownicę" title="Obróć szachownicę"><Icon name="flip" size={19} /></button>
                    <button className="icon-button" onClick={onSettings} aria-label="Wygląd szachownicy" title="Wygląd szachownicy"><Icon name="settings" size={19} /></button>
                    <button className="icon-button board-hint-button" onClick={showHint} disabled={!canPlay} aria-label="Podpowiedź na szachownicy" title="Podpowiedź"><Icon name="hint" size={19} /></button>
                </div>
                <div className="move-navigation">
                    <button className="icon-button" onClick={() => goTo(0)} disabled={safeIndex === 0 || navigationLocked} aria-label="Pozycja początkowa"><Icon name="first" /></button>
                    <button className="icon-button" onClick={() => goTo(safeIndex - 1)} disabled={safeIndex === 0 || navigationLocked} aria-label="Poprzedni ruch"><Icon name="previous" /></button>
                    <button className="icon-button" onClick={() => goTo(safeIndex + 1)} disabled={safeIndex >= historyLimit || navigationLocked} aria-label="Następny ruch" title="Następna rozegrana pozycja"><Icon name="next" /></button>
                    <button className="icon-button" onClick={() => goTo(historyLimit)} disabled={safeIndex >= historyLimit || navigationLocked} aria-label="Ostatnio rozegrana pozycja"><Icon name="last" /></button>
                </div></>}
            </div>
        </aside>
    </main>
}
