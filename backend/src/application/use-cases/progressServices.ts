import type { CourseRepository } from '../ports/coursePorts.js'
import type { ProgressRepository } from '../ports/progressPorts.js'
import { findLessonService } from './courseServices.js'

export function completeLessonService(userId: string, courseId: string, lessonId: string, courses: CourseRepository, progress: ProgressRepository)
{
    findLessonService(courseId, lessonId, courses)
    return progress.complete(userId, courseId, lessonId)
}
