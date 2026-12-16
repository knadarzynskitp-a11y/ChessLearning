import { readdir, readFile, mkdir, writeFile, rename } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import type { OpeningCourse } from '../../backend/src/domain/course.types'
import type { CourseSummary, CourseDetails, LessonDetails, LessonProgress } from '../src/types'
import { localAuth } from './auth.ts'

const coursesDirectory = fileURLToPath(new URL("../../backend/data/courses/", import.meta.url))

function summarize(course: OpeningCourse): CourseSummary
{
    return {
        id: course.id,
        title: course.title,
        language: course.language,
        trainingSide: course.trainingSide,
        chapterCount: course.chapters.length,
        lessonCount: course.chapters.reduce((count, chapter) => count + chapter.lessons.length, 0)
    }
}

function describe(course: OpeningCourse): CourseDetails
{
    return {
        ...summarize(course),
        subcourses: course.subcourses,
        chapters: course.chapters.map(chapter => ({
            id: chapter.id,
            title: chapter.title,
            kind: chapter.kind,
            lessons: chapter.lessons.map(lesson => ({id: lesson.id, order: lesson.order, title: lesson.title, moveCount: lesson.moveCount}))
        }))
    }
}

async function loadCourses()
{
    const files = (await readdir(coursesDirectory)).filter(file => file.endsWith(".json")).sort()
    const courses = await Promise.all(files.map(async file => JSON.parse(await readFile(join(coursesDirectory, file), "utf8")) as OpeningCourse))

    for (const course of courses)
    {
        if (course.schemaVersion !== "1.0.0" || !course.id || !Array.isArray(course.chapters) || !course.comments)
        {
            throw new Error("Nieprawidłowy format pliku kursu w backend/data/courses.")
        }
    }

    if (new Set(courses.map(course => course.id)).size !== courses.length)
    {
        throw new Error("Identyfikatory kursów muszą być unikalne.")
    }

    return courses
}

function reply(response: ServerResponse, status: number, data: unknown)
{
    response.statusCode = status
    response.setHeader("Content-Type", "application/json; charset=utf-8")
    response.setHeader("Cache-Control", "no-store")
    response.end(JSON.stringify(status === 200 ? {success: true, data} : {success: false, message: data}))
}

function handler(courses: OpeningCourse[], initialProgress: LessonProgress[], progressFile: string)
{
    let progress = initialProgress
    let saving = Promise.resolve()
    return async (request: IncomingMessage, response: ServerResponse) => {
        let parts: string[]

        try
        {
            parts = (request.url ?? "").split("?")[0].split("/").filter(Boolean).map(decodeURIComponent)
        }
        catch
        {
            return reply(response, 400, "Nieprawidłowy adres żądania.")
        }

        if (parts[0] === "progress")
        {
            if (request.method === "GET" && parts.length === 1) return reply(response, 200, progress)
            if (request.method !== "POST" || parts.length !== 3) return reply(response, 405, "Nieobsługiwana operacja.")
            const course = courses.find(item => item.id === parts[1])
            if (!course?.chapters.some(chapter => chapter.lessons.some(lesson => lesson.id === parts[2]))) return reply(response, 404, "Nie znaleziono lekcji.")
            const existing = progress.find(item => item.courseId === parts[1] && item.lessonId === parts[2])
            if (existing) return reply(response, 200, existing)
            const item = {courseId: parts[1], lessonId: parts[2], completedAt: new Date().toISOString()}
            const task = saving.then(async () => {
                const current = progress.find(entry => entry.courseId === item.courseId && entry.lessonId === item.lessonId)
                if (current) return
                const next = [...progress, item]
                await mkdir(fileURLToPath(new URL("../.local/", import.meta.url)), {recursive: true})
                await writeFile(`${progressFile}.tmp`, JSON.stringify(next))
                await rename(`${progressFile}.tmp`, progressFile)
                progress = next
            })
            saving = task.catch(() => {})
            try {await task; return reply(response, 200, progress.find(entry => entry.courseId === item.courseId && entry.lessonId === item.lessonId))}
            catch {return reply(response, 500, "Nie udało się zapisać postępu.")}
        }

        if (request.method !== "GET")
        {
            response.setHeader("Allow", "GET")
            return reply(response, 405, "Ta operacja obsługuje tylko odczyt.")
        }

        if (parts[0] !== "courses") return reply(response, 404, "Nie znaleziono zasobu.")
        if (parts.length === 1) return reply(response, 200, courses.map(summarize))

        const course = courses.find(course => course.id === parts[1])
        if (!course) return reply(response, 404, "Nie znaleziono kursu.")
        if (parts.length === 2) return reply(response, 200, describe(course))

        if (parts.length === 4 && parts[2] === "lessons")
        {
            const chapter = course.chapters.find(chapter => chapter.lessons.some(lesson => lesson.id === parts[3]))
            const lesson = chapter?.lessons.find(lesson => lesson.id === parts[3])
            if (!chapter || !lesson) return reply(response, 404, "Nie znaleziono lekcji w tym kursie.")

            const commentIds = [...new Set(Object.values(lesson.nodes).flatMap(node => node.commentIds))]
            const data: LessonDetails = {
                id: lesson.id,
                order: lesson.order,
                title: lesson.title,
                moveCount: lesson.moveCount,
                courseId: course.id,
                courseTitle: course.title,
                chapterId: chapter.id,
                chapterTitle: chapter.title,
                trainingSide: lesson.trainingSide,
                initialFen: lesson.initialFen,
                startNodeId: lesson.startNodeId,
                mainline: lesson.mainline,
                nodes: lesson.nodes,
                comments: Object.fromEntries(commentIds.map(id => {
                    const {text, diagrams, translatorNote} = course.comments[id]
                    return [id, {text, diagrams, translatorNote}]
                }))
            }

            return reply(response, 200, data)
        }

        return reply(response, 404, "Nie znaleziono zasobu.")
    }
}

export function courseApi(email: string, password: string): Plugin
{
    const authenticate = localAuth(email, password)
    async function createHandler()
    {
        const key = createHash("sha256").update(email.trim().toLowerCase()).digest("hex")
        const file = fileURLToPath(new URL(`../.local/progress-${key}.json`, import.meta.url))
        let progress: LessonProgress[] = []
        try {progress = JSON.parse(await readFile(file, "utf8"))}
        catch (err) {if ((err as {code?: string}).code !== "ENOENT") throw err}
        return handler(await loadCourses(), progress, file)
    }
    return {
        name: "chesslearning-local-course-api",
        async configureServer(server)
        {
            server.middlewares.use("/api", authenticate)
            server.middlewares.use("/api", await createHandler())
        },
        async configurePreviewServer(server)
        {
            server.middlewares.use("/api", authenticate)
            server.middlewares.use("/api", await createHandler())
        }
    }
}
