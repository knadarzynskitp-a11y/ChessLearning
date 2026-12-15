import { Router } from 'express'
import type { CourseRepository } from '../../application/ports/coursePorts.js'
import { courseControllers } from '../controllers/courseControllers.js'
import { requireAuth, requirePasswordChanged } from '../middleware/requireAuth.js'

export function courseRoutes(courses: CourseRepository)
{
    const router = Router()
    const controllers = courseControllers(courses)
    router.use(requireAuth, requirePasswordChanged)
    router.get("/", controllers.list)
    router.get("/:courseId", controllers.detail)
    router.get("/:courseId/lessons/:lessonId", controllers.lesson)
    return router
}
