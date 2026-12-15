import jwt from 'jsonwebtoken'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import type { TokenGenerator, AuthTokens } from '../../application/ports/authPorts.js'
import { config } from '../../config.js'
import { AppError } from '../../application/errors/errors.js'

export const accessDuration = 15 * 60 * 1000
export const refreshDuration = 90 * 24 * 60 * 60 * 1000

export function hashToken(token: string)
{
    return createHash("sha256").update(token).digest("hex")
}

export const generateTokens: TokenGenerator = {
    generateTokens(user, familyId = randomUUID()): AuthTokens
    {
        if (Buffer.byteLength(config.jwtSecret) < 32) throw new Error("Ustaw JWT_SECRET o długości co najmniej 32 bajtów.")
        const accessToken = jwt.sign({user_id: user.id, passwordVersion: user.passwordVersion, familyId}, config.jwtSecret, {
            algorithm: "HS256", expiresIn: "15m", issuer: "chesslearning-api", audience: "chesslearning", jwtid: randomUUID()
        })
        const refreshToken = randomBytes(64).toString("hex")
        return {accessToken, refreshToken, tokenHash: hashToken(refreshToken), familyId, passwordVersion: user.passwordVersion, expiresAt: new Date(Date.now() + refreshDuration)}
    }
}

export function verifyToken(token: string)
{
    try
    {
        const data = jwt.verify(token, config.jwtSecret, {algorithms: ["HS256"], issuer: "chesslearning-api", audience: "chesslearning"})
        if (typeof data !== "object" || typeof data.user_id !== "string" || !/^[a-f0-9]{24}$/.test(data.user_id) || typeof data.familyId !== "string" || !Number.isSafeInteger(data.passwordVersion)) throw new Error("Invalid token")
        return {userId: data.user_id, familyId: data.familyId, passwordVersion: data.passwordVersion as number}
    }
    catch
    {
        throw new AppError("Zaloguj się ponownie.", 401)
    }
}
