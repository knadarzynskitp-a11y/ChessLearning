import mongoose from 'mongoose'
import { UserModel } from './models/User.js'
import { RefreshTokenModel } from './models/RefreshToken.js'

export async function connectDatabase(uri: string)
{
    mongoose.set("bufferCommands", false)
    await mongoose.connect(uri, {serverSelectionTimeoutMS: 5000})
    await Promise.all([UserModel.init(), RefreshTokenModel.init()])
}

export async function disconnectDatabase()
{
    await mongoose.disconnect()
}
