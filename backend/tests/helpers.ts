import type { UserRepository, RefreshTokenRepository, RefreshTokenRecord, TokenRevocations } from '../src/application/ports/authPorts.js'
import type { User } from '../src/domain/entities/User.js'

export function repositories()
{
    let user: User | null = null
    let reset: {hash: string, expiresAt: Date} | null = null
    const records = new Map<string, RefreshTokenRecord>()
    const revoked = new Set<string>()
    const users: UserRepository = {
        async findByEmail(email) { return user?.email === email ? {...user} : null },
        async findById(id) { return user?.id === id ? {...user} : null },
        async create(email, passwordHash) { user = {id: "507f1f77bcf86cd799439011", email, passwordHash, mustChangePassword: true, passwordVersion: 0}; return {...user} },
        async changePassword(id, version, passwordHash)
        {
            if (!user || user.id !== id || user.passwordVersion !== version) return null
            user = {...user, passwordHash, passwordVersion: version + 1, mustChangePassword: false}
            reset = null
            return {...user}
        },
        async issueReset(id, version, hash, expiresAt)
        {
            if (!user || user.id !== id || user.passwordVersion !== version) return false
            reset = {hash, expiresAt}
            return true
        },
        async findByResetToken(hash) { return user && reset?.hash === hash && reset.expiresAt > new Date() ? {...user} : null },
        async resetPassword(hash, passwordHash)
        {
            if (!user || reset?.hash !== hash || reset.expiresAt <= new Date()) return null
            user = {...user, passwordHash, passwordVersion: user.passwordVersion + 1, mustChangePassword: false}
            reset = null
            return {...user}
        },
        async removeReset(hash) { if (reset?.hash === hash) reset = null }
    }
    const refreshTokens: RefreshTokenRepository = {
        async create(record) { records.set(record.tokenHash, {...record}) },
        async consume(hash)
        {
            const record = records.get(hash)
            if (!record || record.usedAt || record.expiresAt <= new Date()) return null
            const result = {...record}
            record.usedAt = new Date()
            return result
        },
        async findByHash(hash) { const record = records.get(hash); return record && record.expiresAt > new Date() ? {...record} : null },
        async removeFamily(id) { for (const [hash, record] of records) if (record.familyId === id) records.delete(hash) },
        async removeForUser(id) { for (const [hash, record] of records) if (record.userId === id) records.delete(hash) }
    }
    const revocations: TokenRevocations = {
        async revoke(id) { revoked.add(id) },
        async revoked(id) { return revoked.has(id) }
    }
    return {users, refreshTokens, revocations, records}
}
