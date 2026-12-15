import type { ProgressRepository } from '../../../application/ports/progressPorts.js'
import { LessonProgressModel } from '../models/LessonProgress.js'

function describe(item: {courseId: string, lessonId: string, completedAt: Date})
{
    return {courseId: item.courseId, lessonId: item.lessonId, completedAt: item.completedAt.toISOString()}
}

export const progressRepository: ProgressRepository = {
    async list(userId)
    {
        return (await LessonProgressModel.find({userId}).lean()).map(describe)
    },
    async complete(userId, courseId, lessonId)
    {
        const filter = {userId, courseId, lessonId}
        try
        {
            const item = await LessonProgressModel.findOneAndUpdate(filter, {$setOnInsert: {completedAt: new Date()}}, {upsert: true, returnDocument: "after"}).lean()
            return describe(item!)
        }
        catch (err)
        {
            if ((err as {code?: number}).code !== 11000) throw err
            const item = await LessonProgressModel.findOne(filter).lean()
            if (!item) throw err
            return describe(item)
        }
    }
}
