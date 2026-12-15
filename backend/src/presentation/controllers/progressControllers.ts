import type { Request, Response } from 'express'
import type { CourseRepository } from '../../application/ports/coursePorts.js'
import type { ProgressRepository } from '../../application/ports/progressPorts.js'
import { completeLessonService } from '../../application/use-cases/progressServices.js'

export function progressControllers(courses: CourseRepository, progress: ProgressRepository)
{
    return {
        async list(req: Request, res: Response)
        {
            return res.json({success: true, data: await progress.list(res.locals.user.id)})
        },
        async complete(req: Request, res: Response)
        {
            const data = await completeLessonService(res.locals.user.id, req.params.courseId as string, req.params.lessonId as string, courses, progress)
            return res.json({success: true, data})
        }
    }
}
