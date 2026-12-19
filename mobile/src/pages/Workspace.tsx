import { useEffect, useMemo, useRef, useState } from 'react'
import type { ComponentRef, Dispatch, SetStateAction } from 'react'
import { ActivityIndicator, AppState, BackHandler, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { Chess } from 'chess.js'
import { api } from '../api'
import type { Appearance, ChapterSummary, CourseSummary, CourseDetails, LessonDetails, LessonProgress } from '../types'
import Chessboard from '../components/Chessboard'
import { Button } from '../components/Form'
import ProgressRing from '../components/ProgressRing'
import { useMoveSound } from '../useMoveSound'

export default function Workspace({appearance, onAppearanceChange, onSettings, onError, onTrainingChange}: {appearance: Appearance, onAppearanceChange: Dispatch<SetStateAction<Appearance>>, onSettings: () => void, onError: (err: unknown) => void, onTrainingChange: (training: boolean) => void})
{
    const playMoveSound = useMoveSound()
    const [courseId, setCourseId] = useState("")
    const [lessonId, setLessonId] = useState("")
    const [courses, setCourses] = useState<CourseSummary[]>([])
    const [course, setCourse] = useState<CourseDetails | null>(null)
    const [lesson, setLesson] = useState<LessonDetails | null>(null)
    const [progress, setProgress] = useState<LessonProgress[]>([])
    const [query, setQuery] = useState("")
    const [openSubcourseId, setOpenSubcourseId] = useState("")
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [progressError, setProgressError] = useState("")
    const [attempt, setAttempt] = useState(0)
    const [index, setIndex] = useState(0)
    const [furthest, setFurthest] = useState(0)
    const [pendingReply, setPendingReply] = useState<number | null>(null)
    const [hint, setHint] = useState(false)
    const [mode, setMode] = useState<"learn" | "review" | "fix">("learn")
    const [hinted, setHinted] = useState<number[]>([])
    const [message, setMessage] = useState("")
    const [saving, setSaving] = useState(false)
    const savingLessons = useRef(new Set<string>())
    const openLesson = useRef<LessonDetails | null>(null)
    openLesson.current = lesson
    const [trainingLayout, setTrainingLayout] = useState({width: 0, height: 0})
    const coachScroll = useRef<ComponentRef<typeof ScrollView>>(null)

    useEffect(() => {
        onTrainingChange(Boolean(lessonId))
        return () => onTrainingChange(false)
    }, [lessonId, onTrainingChange])

    useEffect(() => {coachScroll.current?.scrollTo({y: 0, animated: false})}, [lessonId, index, hint, message])

    useEffect(() => {
        const controller = new AbortController()
        function load()
        {
            api<LessonProgress[]>("/progress", undefined, controller.signal)
                .then(result => {setProgress(current => [...result, ...current.filter(item => !result.some(saved => saved.courseId === item.courseId && saved.lessonId === item.lessonId))]); setProgressError("")})
                .catch(err => {if (!controller.signal.aborted) {setProgressError("Nie udało się odczytać postępu."); onError(err)}})
        }
        load()
        const listener = AppState.addEventListener("change", state => {if (state === "active") load()})
        return () => {controller.abort(); listener.remove()}
    }, [attempt, onError])

    function startLesson(nextMode: "learn" | "review", item?: LessonDetails)
    {
        setMode(nextMode)
        setHinted([])
        setIndex(0)
        setFurthest(0)
        setHint(false)
        setMessage("")
        setPendingReply(item?.mainline.length && item.nodes[item.mainline[0]].color !== item.trainingSide ? 0 : null)
    }

    function startFix()
    {
        const positions = [...hinted].sort((a, b) => a - b)
        setHint(false)
        setMessage("")
        setHinted(positions)
        setMode("fix")
        setIndex(positions[0])
    }

    useEffect(() => {
        const controller = new AbortController()
        setLoading(true)
        setError("")
        setQuery("")
        setLesson(null)
        startLesson("learn")
        const path = lessonId ? `/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}` : courseId ? `/courses/${encodeURIComponent(courseId)}` : "/courses"
        api<CourseSummary[] | CourseDetails | LessonDetails>(path, undefined, controller.signal)
            .then(result => {
                if (lessonId)
                {
                    const item = result as LessonDetails
                    setLesson(item)
                    onAppearanceChange(current => ({...current, flipped: item.trainingSide === "black"}))
                    startLesson("learn", item)
                }
                else if (courseId) setCourse(result as CourseDetails)
                else setCourses(result as CourseSummary[])
            })
            .catch(err => {if (!controller.signal.aborted) {setError(err.message); onError(err)}})
            .finally(() => {if (!controller.signal.aborted) setLoading(false)})
        return () => controller.abort()
    }, [courseId, lessonId, attempt, onError, onAppearanceChange])

    function back()
    {
        if (lessonId) setLessonId("")
        else setCourseId("")
    }

    useEffect(() => {
        const listener = BackHandler.addEventListener("hardwareBackPress", () => {
            if (!courseId) return false
            back()
            return true
        })
        return () => listener.remove()
    }, [courseId, lessonId])

    const timeline = useMemo(() => {
        if (!lesson) return {positions: [], error: ""}
        try
        {
            const game = new Chess(lesson.initialFen)
            const positions: {fen: string, from?: string, to?: string}[] = [{fen: game.fen()}]
            for (const id of lesson.mainline)
            {
                const move = game.move(lesson.nodes[id].san!)
                positions.push({fen: game.fen(), from: move.from, to: move.to})
            }
            return {positions, error: ""}
        }
        catch {return {positions: [], error: "Nie można odtworzyć ruchów tej lekcji."}}
    }, [lesson])

    const position = timeline.positions[index]
    const nodeIds = lesson ? [lesson.startNodeId, ...lesson.mainline] : []
    const node = lesson?.nodes[nodeIds[index]]
    const next = lesson?.nodes[nodeIds[index + 1]]
    const previous = lesson?.nodes[nodeIds[index - 1]]
    const waiting = pendingReply === index && pendingReply !== null
    const canPlay = Boolean(lesson && !loading && !timeline.error && !waiting && next?.color === lesson.trainingSide)
    const ready = Boolean(lesson && !loading && !error && !timeline.error)
    const variantFinished = ready && index === lesson?.mainline.length && !waiting
    const finished = mode === "learn" && variantFinished
    const reviewFinished = ready && hinted.length === 0 && (mode === "fix" || mode === "review" && variantFinished)
    const canReview = Boolean(lesson?.mainline.some(id => lesson.nodes[id].color === lesson.trainingSide))
    const navigationLocked = waiting || mode === "fix"
    const expected = timeline.positions[index + 1]
    const hintMove = hint && canPlay && expected?.from && expected.to ? {from: expected.from, to: expected.to} : undefined
    const explanation = node && previous?.color === lesson?.trainingSide && node.color !== lesson?.trainingSide ? [previous, node] : node ? [node] : []
    const comments = explanation.flatMap(item => item.commentIds.map(id => ({id, node: item, comment: lesson!.comments[id]})))
    const completed = (id: string, lesson: string) => progress.some(item => item.courseId === id && item.lessonId === lesson)
    const chaptersPercent = (chapterIds: string[]) => {
        const lessons = course?.chapters.filter(item => chapterIds.includes(item.id)).flatMap(item => item.lessons) ?? []
        const done = lessons.filter(item => completed(courseId, item.id)).length
        return lessons.length ? Math.floor(done / lessons.length * 100) : 0
    }

    function showProgress(chapterIds: string[], completedLabel: string)
    {
        const percent = chaptersPercent(chapterIds)
        if (percent === 100) return <Text style={styles.check} accessibilityLabel={completedLabel}>✓</Text>
        return percent > 0 && <ProgressRing percent={percent} />
    }

    function showChapter(chapter: ChapterSummary)
    {
        return <View style={styles.chapter} key={chapter.id}><View style={styles.chapterHeader}><Text accessibilityRole="header" style={styles.chapterTitle}>{chapter.title}</Text>{showProgress([chapter.id], "Sekcja ukończona")}</View>{chapter.lessons.map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`${item.title}${completed(courseId, item.id) ? ", lekcja ukończona" : ""}`} onPress={() => setLessonId(item.id)} style={styles.lessonRow}><Text style={styles.order}>{String(item.order).padStart(2, "0")}</Text><Text style={styles.lessonTitle}>{item.title}</Text>{completed(courseId, item.id) && <Text style={styles.check} accessibilityLabel="Lekcja ukończona">✓</Text>}<Text style={styles.arrow}>›</Text></Pressable>)}</View>
    }

    useEffect(() => {
        if (!waiting || !lesson || !next || next.color === lesson.trainingSide) return
        const timer = setTimeout(() => {
            playMoveSound()
            setIndex(current => current + 1)
            setFurthest(current => Math.max(current, index + 1))
            setPendingReply(null)
            setMessage("")
            setHint(false)
        }, 1000)
        return () => clearTimeout(timer)
    }, [waiting, lesson, next, index, playMoveSound])

    async function finishLesson()
    {
        if (!lesson || !finished) return
        const key = JSON.stringify([lesson.courseId, lesson.id])
        if (savingLessons.current.has(key)) return
        savingLessons.current.add(key)
        setSaving(true)
        setProgressError("")
        try
        {
            const item = await api<LessonProgress>(`/progress/${encodeURIComponent(lesson.courseId)}/${encodeURIComponent(lesson.id)}`, {})
            setProgress(current => [...current.filter(entry => entry.courseId !== item.courseId || entry.lessonId !== item.lessonId), item])
            if (openLesson.current !== lesson) return
            if (canReview) startLesson("review", lesson)
            else setLessonId("")
        }
        catch (err) {setProgressError("Nie udało się zapisać ukończenia lekcji."); onError(err)}
        finally {savingLessons.current.delete(key); setSaving(savingLessons.current.size > 0)}
    }

    function playMove(from: string, to: string)
    {
        if (!canPlay || !lesson) return
        if (from !== expected?.from || to !== expected.to) {setMessage("To nie jest ruch z tego wariantu. Skorzystaj z podpowiedzi."); return}
        const nextIndex = index + 1
        setIndex(nextIndex)
        setFurthest(current => Math.max(current, nextIndex))
        playMoveSound()
        setHint(false)
        setMessage("")
        const reply = lesson.nodes[nodeIds[nextIndex + 1]]
        setPendingReply(mode !== "fix" && reply && reply.color !== lesson.trainingSide ? nextIndex : null)
    }

    function showHint()
    {
        const waitingPositions = mode === "fix" ? hinted.slice(1) : hinted
        if (mode !== "learn" && !waitingPositions.includes(index)) setHinted([...hinted, index])
        setHint(true)
        setMessage("")
    }

    useEffect(() => {
        if (mode !== "fix" || !ready || index !== hinted[0] + 1) return
        const timer = setTimeout(() => {
            const left = hinted.slice(1)
            setHinted(left)
            if (left.length) setIndex(left[0])
        }, 1000)
        return () => clearTimeout(timer)
    }, [mode, ready, hinted, index])

    function goTo(nextIndex: number)
    {
        setIndex(Math.max(0, Math.min(furthest, nextIndex)))
        setHint(false)
        setMessage("")
    }

    const search = query.trim().toLocaleLowerCase("pl")
    const chapters = course?.chapters.map(chapter => ({...chapter, lessons: chapter.title.toLocaleLowerCase("pl").includes(search) ? chapter.lessons : chapter.lessons.filter(item => item.title.toLocaleLowerCase("pl").includes(search))})).filter(chapter => chapter.lessons.length) ?? []

    const boardSize = Math.max(0, Math.min(trainingLayout.width - 16, trainingLayout.height - 136 - Math.min(144, Math.max(64, trainingLayout.height * .18))))

    const modeMessage = reviewFinished ? "Brawo, powtórka zaliczona. Wszystkie ruchy zagrane samodzielnie."
        : mode === "fix" ? canPlay ? "Tu była podpowiedź. Teraz zagraj ten ruch samodzielnie." : "Dobrze!"
        : mode === "review" && variantFinished ? "Koniec wariantu. Teraz zagraj samodzielnie pozycje, w których była podpowiedź."
        : mode === "review" && canPlay ? "Powtórka. Zagraj ruch z pamięci. Jeśli utkniesz, weź podpowiedź i graj dalej." : ""
    const modeStatus = !ready || mode === "learn" ? "" : reviewFinished ? "Powtórka zaliczona" : mode === "fix" ? `Samodzielnie · zostało: ${new Set(hinted).size}` : "Powtórka"
    const toolbarAction = finished ? {label: canReview ? "Ukończ lekcję i powtórz" : "Ukończ lekcję", run: () => void finishLesson()}
        : reviewFinished ? {label: "Zakończ powtórkę", run: back}
        : mode === "review" && variantFinished ? {label: `Zagraj samodzielnie (${hinted.length})`, run: startFix} : null

    if (lessonId) return <View style={styles.lessonScreen} onLayout={event => setTrainingLayout(event.nativeEvent.layout)}>
        <View style={styles.lessonHeader}>
            <Pressable accessibilityRole="button" accessibilityLabel="Wróć do lekcji kursu" onPress={back} style={styles.backButton}><Text style={styles.controlText}>‹</Text></Pressable>
            <Text numberOfLines={1} style={styles.lessonHeading}>{lesson?.title ?? "Lekcja"}</Text>
            {completed(courseId, lessonId) && <Text style={styles.completion} accessibilityLabel="Lekcja ukończona">✓</Text>}
            <Text style={styles.muted}>{index} / {lesson?.mainline.length ?? "—"}</Text>
        </View>
        <View style={styles.fixedCoach}>
            <View style={styles.coachHeader}><Image source={require('../../assets/coach-avatar.png')} style={styles.avatar} /><View style={styles.grow}><Text style={styles.courseTitle}>Twój trener</Text><Text accessibilityLiveRegion="polite" style={styles.muted}>{loading ? "Wczytuję…" : modeStatus ? modeStatus : waiting ? "Odpowiedź przeciwnika" : canPlay ? "Twój ruch" : lesson && !next ? "Lekcja zakończona" : "Rozegrana pozycja"}</Text></View></View>
            <ScrollView ref={coachScroll} style={styles.coachScroll} contentContainerStyle={styles.coachText} nestedScrollEnabled>
                {loading && <Text style={styles.prompt}>Wczytuję lekcję…</Text>}
                {(error || timeline.error) ? <><Text accessibilityRole="alert" style={styles.trainingError}>{error || timeline.error}</Text><Button title="Spróbuj ponownie" onPress={() => setAttempt(current => current + 1)} /></> : null}
                {lesson && !loading && !error && !timeline.error && <>
                    <Text accessibilityLiveRegion="polite" style={styles.prompt}>{message || (hintMove ? `Zagraj z ${hintMove.from} na ${hintMove.to}. Ruch z kursu: ${next?.san}.` : modeMessage ? modeMessage : waiting ? "Przeciwnik odpowiada po 1 sekundzie…" : canPlay ? "Twój ruch. Przesuń figurę lub dotknij figury i pola docelowego." : !next ? "Ten wariant masz już za sobą. Możesz powtórzyć ruchy lub wybrać kolejną lekcję." : "Wróć do swojego ruchu i zagraj go jeszcze raz.")}</Text>
                    {mode === "learn" && canReview && !variantFinished && completed(courseId, lessonId) && <Button secondary title="Zacznij powtórkę" onPress={() => startLesson("review", lesson)} />}
                    {mode === "learn" && comments.map(({id, node: commentNode, comment}) => <View key={`${commentNode.id}-${id}`} style={styles.comment}><Text style={styles.commentPosition}>{commentNode.san ? `${commentNode.moveNumber}${commentNode.color === "white" ? "." : "..."} ${commentNode.san}` : "Pozycja początkowa"}</Text><Text style={styles.commentText}>{comment.text}</Text>{comment.diagrams?.map(diagram => <View style={styles.diagram} key={diagram.id}><Chessboard fen={diagram.fen} appearance={appearance} /></View>)}{comment.translatorNote && <Text style={styles.translator}>Uwaga tłumacza: {comment.translatorNote}</Text>}</View>)}
                    {saving && <Text style={styles.prompt}>Zapisuję ukończenie…</Text>}
                </>}
                {progressError ? <><Text accessibilityRole="alert" style={styles.trainingError}>{progressError}</Text><Button secondary title="Ponów zapis postępu" onPress={() => finished ? void finishLesson() : setAttempt(current => current + 1)} /></> : null}
            </ScrollView>
        </View>
        <View style={{width: boardSize, height: boardSize, alignSelf: "center"}}>
            {lesson && position && !loading && !error && !timeline.error && <Chessboard key={lesson.id} fen={position.fen} appearance={appearance} onMove={canPlay ? playMove : undefined} lastMove={position.from && position.to ? {from: position.from, to: position.to} : undefined} hintMove={hintMove} />}
        </View>
        <View style={styles.fixedToolbar}>
            {toolbarAction ? <Pressable accessibilityRole="button" accessibilityLabel={saving ? "Zapisuję ukończenie lekcji" : toolbarAction.label} accessibilityState={{disabled: saving, busy: saving}} disabled={saving} onPress={toolbarAction.run} style={({pressed}) => [styles.finishButton, pressed && styles.pressedControl, saving && styles.disabledControl]}><Text style={styles.finishCheck} accessibilityElementsHidden>✓</Text><Text style={styles.finishText}>{saving ? "Zapisuję…" : toolbarAction.label}</Text>{saving ? <ActivityIndicator color="#ecfff3" /> : <Text style={styles.finishArrow} accessibilityElementsHidden>→</Text>}</Pressable> : [
                {label: "Obróć szachownicę", icon: "↻", action: () => onAppearanceChange(current => ({...current, flipped: !current.flipped})), disabled: false},
                {label: "Wygląd szachownicy", icon: "⚙", action: onSettings, disabled: false},
                {label: "Podpowiedź", icon: "💡", action: showHint, disabled: !canPlay},
                {label: "Pozycja początkowa", icon: "|‹", action: () => goTo(0), disabled: index === 0 || navigationLocked},
                {label: "Poprzedni ruch", icon: "‹", action: () => goTo(index - 1), disabled: index === 0 || navigationLocked},
                {label: "Następny rozegrany ruch", icon: "›", action: () => goTo(index + 1), disabled: index >= furthest || navigationLocked},
                {label: "Ostatnio rozegrana pozycja", icon: "›|", action: () => goTo(furthest), disabled: index >= furthest || navigationLocked}
            ].map(control => <Pressable key={control.label} accessibilityRole="button" accessibilityLabel={control.label} accessibilityState={{disabled: control.disabled}} disabled={control.disabled} onPress={control.action} style={({pressed}) => [styles.control, control.disabled && styles.disabledControl, pressed && styles.pressedControl]}><Text style={styles.controlText}>{control.icon}</Text></Pressable>)}
        </View>
    </View>

    return <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.library}>
            {courseId && <Button secondary title="‹ Wszystkie kursy" onPress={back} />}
            {progressError ? <View><Text accessibilityRole="alert" style={styles.error}>{progressError}</Text><Button secondary title="Spróbuj ponownie" onPress={() => finished ? void finishLesson() : setAttempt(current => current + 1)} /></View> : null}
            {loading && <Text accessibilityLiveRegion="polite" style={styles.muted}>Wczytuję…</Text>}
            {error ? <><Text accessibilityRole="alert" style={styles.error}>{error}</Text><Button title="Spróbuj ponownie" onPress={() => setAttempt(current => current + 1)} /></> : null}
            {timeline.error ? <Text accessibilityRole="alert" style={styles.error}>{timeline.error}</Text> : null}
            {!lessonId && !loading && !error && <>
                <Text accessibilityRole="header" style={styles.title}>{courseId ? course?.title : "Wybierz kurs"}</Text>
                <TextInput accessibilityLabel={courseId ? "Szukaj lekcji" : "Szukaj kursu"} placeholder={courseId ? "Szukaj wariantu…" : "Szukaj kursu…"} placeholderTextColor="#8c98ab" value={query} onChangeText={setQuery} style={styles.search} />
                {!courseId ? <>
                    {courses.filter(item => item.title.toLocaleLowerCase("pl").includes(search)).map(item => <Pressable key={item.id} accessibilityRole="button" onPress={() => setCourseId(item.id)} style={styles.course}>
                        <Image source={require('../../assets/app-icon.png')} style={styles.courseIcon} />
                        <View style={styles.grow}><Text style={styles.eyebrow}>REPERTUAR {item.trainingSide === "white" ? "BIAŁYMI" : "CZARNYMI"}</Text><Text style={styles.courseTitle}>{item.title}</Text><Text style={styles.muted}>Lekcje: {item.lessonCount} · Sekcje: {item.chapterCount}</Text></View><Text style={styles.arrow}>›</Text>
                    </Pressable>)}
                    {!courses.some(item => item.title.toLocaleLowerCase("pl").includes(search)) && <Text style={styles.muted}>Brak pasujących kursów.</Text>}
                </> : <>
                    {course?.subcourses ? course.subcourses.map(subcourse => {
                        const subcourseChapters = chapters.filter(chapter => subcourse.chapterIds.includes(chapter.id))
                        const open = Boolean(search) || openSubcourseId === subcourse.id
                        return subcourseChapters.length > 0 && <View style={styles.subcourse} key={subcourse.id}>
                            <Pressable accessibilityRole="button" accessibilityState={{expanded: open}} onPress={() => setOpenSubcourseId(open ? "" : subcourse.id)} style={styles.subcourseHeader}><Text style={styles.subcourseTitle}>{subcourse.title}</Text>{showProgress(subcourse.chapterIds, "Podkurs ukończony")}<Text style={styles.arrow}>{open ? "⌄" : "›"}</Text></Pressable>
                            {open && subcourseChapters.map(showChapter)}
                        </View>
                    }) : chapters.map(showChapter)}
                    {chapters.length === 0 && <Text style={styles.muted}>Brak pasujących lekcji.</Text>}
                </>}
            </>}
        </View>
    </ScrollView>
}

const styles = StyleSheet.create({
    lessonScreen: {flex: 1, minHeight: 0, padding: 8, gap: 8},
    lessonHeader: {height: 44, flexDirection: "row", alignItems: "center", gap: 8},
    backButton: {width: 44, height: 44, alignItems: "center", justifyContent: "center"},
    lessonHeading: {flex: 1, color: "#dce5f6", fontSize: 14, fontWeight: "600"},
    fixedCoach: {flex: 1, minHeight: 0, padding: 8, gap: 8, backgroundColor: "#2b2d33", borderRadius: 8, overflow: "hidden"},
    coachScroll: {flex: 1, minHeight: 0, backgroundColor: "#e8ebf0", borderRadius: 8},
    coachText: {padding: 12, gap: 12},
    trainingError: {color: "#a32929", fontSize: 13, lineHeight: 22},
    fixedToolbar: {height: 52, flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "#292c32", borderRadius: 6},
    finishButton: {flex: 1, height: 44, marginHorizontal: 4, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 8, borderWidth: 1, borderColor: "#6cd499", backgroundColor: "#28774d"},
    finishCheck: {color: "#b0f4ca", fontSize: 21, fontWeight: "700"},
    finishText: {flex: 1, color: "#f0fff5", fontSize: 15, fontWeight: "700", textAlign: "center"},
    finishArrow: {color: "#b0f4ca", fontSize: 22},
    control: {width: 44, minWidth: 36, height: 44, flexShrink: 1, alignItems: "center", justifyContent: "center"},
    controlText: {color: "#b8c5dd", fontSize: 25},
    disabledControl: {opacity: .3},
    pressedControl: {backgroundColor: "#3a3e48"},
    container: {padding: 12, paddingBottom: 28, gap: 14, alignItems: "center"},
    library: {width: "100%", maxWidth: 760, gap: 10},
    title: {fontSize: 22, fontWeight: "600", color: "#e2e4e9", lineHeight: 30},
    muted: {color: "#a0a9ba", fontSize: 13, lineHeight: 21},
    error: {color: "#edacaa", fontSize: 13, lineHeight: 22},
    search: {minHeight: 48, borderWidth: 1, borderColor: "#454c58", borderRadius: 8, backgroundColor: "#25282f", color: "#e4e9f2", fontSize: 16, padding: 12},
    course: {flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 10, borderWidth: 1, borderColor: "#424751", padding: 16, backgroundColor: "#33363f"},
    courseIcon: {width: 44, height: 60, resizeMode: "contain"},
    grow: {flex: 1, gap: 8},
    eyebrow: {fontSize: 10, color: "#94a8cd", letterSpacing: 1},
    courseTitle: {fontSize: 16, fontWeight: "600", color: "#e2e4e9", lineHeight: 24},
    arrow: {fontSize: 22, color: "#91a2bc"},
    subcourse: {gap: 10},
    subcourseHeader: {flexDirection: "row", alignItems: "center", gap: 8, minHeight: 52, borderRadius: 8, backgroundColor: "#3a3f4a", paddingRight: 14},
    subcourseTitle: {flex: 1, color: "#e2e4e9", padding: 14, fontSize: 15, fontWeight: "600", lineHeight: 22},
    chapter: {borderWidth: 1, borderColor: "#3f444e", borderRadius: 8, overflow: "hidden"},
    chapterHeader: {flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#30343c", paddingRight: 14},
    chapterTitle: {flex: 1, color: "#dce2ed", padding: 14, fontSize: 14, fontWeight: "600", lineHeight: 22},
    lessonRow: {flexDirection: "row", alignItems: "center", gap: 10, padding: 14, minHeight: 52, borderTopWidth: 1, borderColor: "#373c45", backgroundColor: "#282b32"},
    order: {color: "#8090a9", fontSize: 11},
    lessonTitle: {flex: 1, color: "#bcc6d7", fontSize: 13, lineHeight: 22},
    check: {color: "#6ee7a0", backgroundColor: "#254939", borderRadius: 14, fontSize: 18, fontWeight: "700", width: 28, height: 28, textAlign: "center", lineHeight: 28},
    completion: {color: "#6ee7a0", fontSize: 14, fontWeight: "600"},
    coachHeader: {flexDirection: "row", alignItems: "center", gap: 12},
    avatar: {width: 32, height: 40, resizeMode: "contain"},
    comment: {gap: 8},
    commentPosition: {color: "#526b90", fontSize: 12, fontWeight: "600"},
    commentText: {color: "#263345", fontSize: 15, lineHeight: 26},
    translator: {color: "#53647b", fontSize: 12, lineHeight: 21},
    prompt: {color: "#53647b", fontSize: 13, lineHeight: 23},
    diagram: {width: "100%", maxWidth: 230, alignSelf: "center", marginVertical: 8}
})
