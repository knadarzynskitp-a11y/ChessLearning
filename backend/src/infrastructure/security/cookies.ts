import type { Request, Response } from 'express'
import type { AuthTokens } from '../../application/ports/authPorts.js'
import { accessDuration, refreshDuration } from './jwt.js'
import { config } from '../../config.js'

export function readCookie(req: Request, name: string)
{
    return req.headers.cookie?.split(";").map(part => part.trim()).find(part => part.startsWith(`${name}=`))?.slice(name.length + 1) ?? ""
}

export function setTokens(res: Response, tokens: AuthTokens)
{
    const options = {httpOnly: true, secure: config.production, sameSite: "strict" as const}
    res.cookie("accessToken", tokens.accessToken, {...options, maxAge: accessDuration, path: "/api"})
    res.cookie("refreshToken", tokens.refreshToken, {...options, maxAge: refreshDuration, path: "/api/auth"})
    res.clearCookie("chesslearning_session", {...options, path: "/api"})
}

export function clearTokens(res: Response)
{
    const options = {httpOnly: true, secure: config.production, sameSite: "strict" as const}
    res.clearCookie("accessToken", {...options, path: "/api"})
    res.clearCookie("refreshToken", {...options, path: "/api/auth"})
    res.clearCookie("chesslearning_session", {...options, path: "/api"})
}
