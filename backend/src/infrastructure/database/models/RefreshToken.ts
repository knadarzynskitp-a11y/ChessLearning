import { Schema, model } from 'mongoose'

const refreshTokenSchema = new Schema({
    userId: {type: Schema.Types.ObjectId, ref: "User", required: true, index: true},
    tokenHash: {type: String, required: true, unique: true},
    familyId: {type: String, required: true, index: true},
    passwordVersion: {type: Number, required: true},
    expiresAt: {type: Date, required: true, expires: 0},
    usedAt: Date
}, {timestamps: true, versionKey: false})

export const RefreshTokenModel = model("RefreshToken", refreshTokenSchema)
