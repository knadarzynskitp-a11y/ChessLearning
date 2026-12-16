import type { OpeningCourse } from '../../domain/course.types.js'
import type { CourseRepository } from '../ports/coursePorts.js'
import { AppError } from '../errors/errors.js'

function summarize(course: OpeningCourse)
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

export function listCoursesService(courses: CourseRepository)
{
    return courses.list().map(summarize)
}

export function findCourseService(courseId: string, courses: CourseRepository)
{
    const course = courses.findById(courseId)
    if (!course) throw new AppError("Nie znaleziono kursu.", 404)
    return course
}

export function getCourseService(courseId: string, courses: CourseRepository)
{
    const course = findCourseService(courseId, courses)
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

export function findLessonService(courseId: string, lessonId: string, courses: CourseRepository)
{
    const course = findCourseService(courseId, courses)
    const chapter = course.chapters.find(chapter => chapter.lessons.some(lesson => lesson.id === lessonId))
    const lesson = chapter?.lessons.find(lesson => lesson.id === lessonId)
    if (!chapter || !lesson) throw new AppError("Nie znaleziono lekcji w tym kursie.", 404)
    return {course, chapter, lesson}
}

export function getLessonService(courseId: string, lessonId: string, courses: CourseRepository)
{
    const {course, chapter, lesson} = findLessonService(courseId, lessonId, courses)
    const commentIds = [...new Set(Object.values(lesson.nodes).flatMap(node => node.commentIds))]

    return {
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
}
