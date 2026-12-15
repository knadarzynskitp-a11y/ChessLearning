import { Schema, model } from 'mongoose'

const userSchema = new Schema({
    email: {type: String, required: true, unique: true, trim: true, lowercase: true, maxlength: 254},
    passwordHash: {type: String, required: true, select: false},
    mustChangePassword: {type: Boolean, default: true, required: true},
    passwordVersion: {type: Number, default: 0, required: true},
    resetTokenHash: {type: String, select: false, unique: true, sparse: true},
    resetExpiresAt: {type: Date, select: false}
}, {timestamps: true, versionKey: false})

export const UserModel = model("User", userSchema)
