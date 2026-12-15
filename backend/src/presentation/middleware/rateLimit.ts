import { createHash } from 'node:crypto'
import type { Request, Response, NextFunction } from 'express'
import { redis } from '../../infrastructure/cache/redis.js'
import { AppError } from '../../application/errors/errors.js'

const increment = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
return {count, redis.call('PTTL', KEYS[1])}
`

export function emailKey(req: Request)
{
    return typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase().slice(0, 254) : "invalid"
}

export function rateLimit(name: string, max: number, windowMs: number, identify: (req: Request, res: Response) => string = req => req.ip ?? "local")
{
    return async (req: Request, res: Response, next: NextFunction) => {
        if (!redis.isReady) throw new AppError("Usługa logowania jest chwilowo niedostępna.", 503)
        const identifier = createHash("sha256").update(identify(req, res)).digest("hex")
        const result = await redis.eval(increment, {keys: [`chesslearning:limit:${name}:${identifier}`], arguments: [String(windowMs)]}) as number[]
        if (result[0] > max)
        {
            res.setHeader("Retry-After", Math.max(1, Math.ceil(result[1] / 1000)))
            throw new AppError("Za dużo prób. Spróbuj ponownie później.", 429)
        }
        next()
    }
}
