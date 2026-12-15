import { Router } from 'express'
import type { CourseRepository } from '../../application/ports/coursePorts.js'
import type { ProgressRepository } from '../../application/ports/progressPorts.js'
import { progressControllers } from '../controllers/progressControllers.js'
import { requireAuth, requirePasswordChanged } from '../middleware/requireAuth.js'

export function progressRoutes(courses: CourseRepository, progress: ProgressRepository)
{
    const router = Router()
    const controllers = progressControllers(courses, progress)
    router.use(requireAuth, requirePasswordChanged)
    router.get("/", controllers.list)
    router.post("/:courseId/:lessonId", controllers.complete)
    return router
}
