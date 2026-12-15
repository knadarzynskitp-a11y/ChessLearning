import { Schema, model } from 'mongoose'

const progressSchema = new Schema({
    userId: {type: Schema.Types.ObjectId, ref: "User", required: true},
    courseId: {type: String, required: true},
    lessonId: {type: String, required: true},
    completedAt: {type: Date, required: true, default: Date.now}
}, {versionKey: false})

progressSchema.index({userId: 1, courseId: 1, lessonId: 1}, {unique: true})

export const LessonProgressModel = model("LessonProgress", progressSchema)
