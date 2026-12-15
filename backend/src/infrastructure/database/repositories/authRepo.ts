import type { UserRepository, RefreshTokenRepository, RefreshTokenRecord } from '../../../application/ports/authPorts.js'
import type { User } from '../../../domain/entities/User.js'
import { UserModel } from '../models/User.js'
import { RefreshTokenModel } from '../models/RefreshToken.js'

function describe(user: {_id: {toString(): string}, email: string, passwordHash?: string, mustChangePassword?: boolean, passwordVersion?: number}): User
{
    return {id: user._id.toString(), email: user.email, passwordHash: user.passwordHash ?? "", mustChangePassword: user.mustChangePassword !== false, passwordVersion: user.passwordVersion ?? 0}
}

export const userRepository: UserRepository = {
    async findByEmail(email)
    {
        const user = await UserModel.findOne({email}).select("+passwordHash").lean()
        return user ? describe(user) : null
    },
    async findById(id)
    {
        const user = await UserModel.findById(id).select("+passwordHash").lean()
        return user ? describe(user) : null
    },
    async create(email, passwordHash)
    {
        return describe(await UserModel.create({email, passwordHash, mustChangePassword: true}))
    },
    async changePassword(id, version, passwordHash)
    {
        const user = await UserModel.findOneAndUpdate({_id: id, $expr: {$eq: [{$ifNull: ["$passwordVersion", 0]}, version]}}, {
            $set: {passwordHash, mustChangePassword: false},
            $inc: {passwordVersion: 1},
            $unset: {resetTokenHash: 1, resetExpiresAt: 1}
        }, {returnDocument: "after"}).select("+passwordHash").lean()
        return user ? describe(user) : null
    },
    async issueReset(id, version, tokenHash, expiresAt)
    {
        const result = await UserModel.updateOne({_id: id, $expr: {$eq: [{$ifNull: ["$passwordVersion", 0]}, version]}}, {$set: {resetTokenHash: tokenHash, resetExpiresAt: expiresAt}})
        return result.matchedCount === 1
    },
    async findByResetToken(tokenHash)
    {
        const user = await UserModel.findOne({resetTokenHash: tokenHash, resetExpiresAt: {$gt: new Date()}}).select("+passwordHash").lean()
        return user ? describe(user) : null
    },
    async resetPassword(tokenHash, passwordHash)
    {
        const user = await UserModel.findOneAndUpdate({resetTokenHash: tokenHash, resetExpiresAt: {$gt: new Date()}}, {
            $set: {passwordHash, mustChangePassword: false},
            $inc: {passwordVersion: 1},
            $unset: {resetTokenHash: 1, resetExpiresAt: 1}
        }, {returnDocument: "after"}).select("+passwordHash").lean()
        return user ? describe(user) : null
    },
    async removeReset(tokenHash)
    {
        await UserModel.updateOne({resetTokenHash: tokenHash}, {$unset: {resetTokenHash: 1, resetExpiresAt: 1}})
    }
}

function describeRefresh(record: {userId: {toString(): string}, tokenHash: string, familyId: string, passwordVersion: number, expiresAt: Date, usedAt?: Date | null}): RefreshTokenRecord
{
    return {userId: record.userId.toString(), tokenHash: record.tokenHash, familyId: record.familyId, passwordVersion: record.passwordVersion, expiresAt: record.expiresAt, usedAt: record.usedAt ?? undefined}
}

export const refreshTokenRepository: RefreshTokenRepository = {
    async create(record)
    {
        await RefreshTokenModel.create(record)
    },
    async consume(tokenHash)
    {
        const record = await RefreshTokenModel.findOneAndUpdate({tokenHash, usedAt: {$exists: false}, expiresAt: {$gt: new Date()}}, {$set: {usedAt: new Date()}}, {returnDocument: "before"}).lean()
        return record ? describeRefresh(record) : null
    },
    async findByHash(tokenHash)
    {
        const record = await RefreshTokenModel.findOne({tokenHash, expiresAt: {$gt: new Date()}}).lean()
        return record ? describeRefresh(record) : null
    },
    async removeFamily(familyId)
    {
        await RefreshTokenModel.deleteMany({familyId})
    },
    async removeForUser(userId)
    {
        await RefreshTokenModel.deleteMany({userId})
    }
}
