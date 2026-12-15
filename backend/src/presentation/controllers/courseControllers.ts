import type { Request, Response } from 'express'
import type { CourseRepository } from '../../application/ports/coursePorts.js'
import * as Service from '../../application/use-cases/courseServices.js'

export function courseControllers(courses: CourseRepository)
{
    return {
        list(req: Request, res: Response)
        {
            return res.json({success: true, data: Service.listCoursesService(courses)})
        },
        detail(req: Request, res: Response)
        {
            return res.json({success: true, data: Service.getCourseService(req.params.courseId as string, courses)})
        },
        lesson(req: Request, res: Response)
        {
            return res.json({success: true, data: Service.getLessonService(req.params.courseId as string, req.params.lessonId as string, courses)})
        }
    }
}
