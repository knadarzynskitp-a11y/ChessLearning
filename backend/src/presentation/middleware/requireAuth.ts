import type { Request, Response, NextFunction } from 'express'
import { userRepository } from '../../infrastructure/database/repositories/authRepo.js'
import { verifyToken } from '../../infrastructure/security/jwt.js'
import { readCookie } from '../../infrastructure/security/cookies.js'
import { tokenRevocations, redis } from '../../infrastructure/cache/redis.js'
import { AppError } from '../../application/errors/errors.js'

export async function requireAuth(req: Request, res: Response, next: NextFunction)
{
    if (!redis.isReady) throw new AppError("Usługa logowania jest chwilowo niedostępna.", 503)
    const authorization = req.get("Authorization")
    const data = verifyToken(authorization?.startsWith("Bearer ") ? authorization.slice(7) : readCookie(req, "accessToken"))
    if (await tokenRevocations.revoked(data.familyId)) throw new AppError("Zaloguj się ponownie.", 401)
    const user = await userRepository.findById(data.userId)
    if (!user || data.passwordVersion !== user.passwordVersion) throw new AppError("Zaloguj się ponownie.", 401)
    res.locals.user = {id: user.id, email: user.email, mustChangePassword: user.mustChangePassword}
    next()
}

export function requirePasswordChanged(req: Request, res: Response, next: NextFunction)
{
    if (res.locals.user.mustChangePassword) throw new AppError("Zmień hasło tymczasowe, aby korzystać z kursów.", 403, "PASSWORD_CHANGE_REQUIRED")
    next()
}

