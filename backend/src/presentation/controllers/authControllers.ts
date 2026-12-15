import type { Request, Response } from 'express'
import * as Service from '../../application/use-cases/authServices.js'
import type { MailSender } from '../../application/ports/authPorts.js'
import { userRepository, refreshTokenRepository } from '../../infrastructure/database/repositories/authRepo.js'
import { passwordHasher } from '../../infrastructure/security/password.js'
import { generateTokens, hashToken, verifyToken } from '../../infrastructure/security/jwt.js'
import { readCookie, setTokens, clearTokens } from '../../infrastructure/security/cookies.js'
import { tokenRevocations } from '../../infrastructure/cache/redis.js'
import { config } from '../../config.js'

async function revokeCurrent(req: Request)
{
    const raw = readCookie(req, "refreshToken")
    const record = /^[a-f0-9]{128}$/.test(raw) ? await refreshTokenRepository.findByHash(hashToken(raw)) : null
    let familyId = record?.familyId
    if (!familyId)
    {
        try { familyId = verifyToken(readCookie(req, "accessToken")).familyId } catch {}
    }
    if (familyId)
    {
        await tokenRevocations.revoke(familyId)
        await refreshTokenRepository.removeFamily(familyId)
    }
}

export async function loginController(req: Request, res: Response)
{
    const result = await Service.loginService(req.body?.email, req.body?.password, userRepository, passwordHasher, refreshTokenRepository, generateTokens)
    await revokeCurrent(req)
    setTokens(res, result.tokens)
    return res.json({success: true, data: result.user})
}

export async function refreshController(req: Request, res: Response)
{
    try
    {
        const result = await Service.refreshService(readCookie(req, "refreshToken"), userRepository, refreshTokenRepository, generateTokens, tokenRevocations)
        setTokens(res, result.tokens)
        return res.json({success: true, data: result.user})
    }
    catch (err)
    {
        if ((err as {status?: number}).status === 401) clearTokens(res)
        throw err
    }
}

export function loggedController(req: Request, res: Response)
{
    return res.json({success: true, data: {email: res.locals.user.email, mustChangePassword: res.locals.user.mustChangePassword}})
}

export async function logoutController(req: Request, res: Response)
{
    await revokeCurrent(req)
    clearTokens(res)
    return res.json({success: true, data: null})
}

export async function changePasswordController(req: Request, res: Response)
{
    const result = await Service.changePasswordService(res.locals.user.id, req.body?.currentPassword, req.body?.newPassword, userRepository, passwordHasher, refreshTokenRepository, generateTokens)
    setTokens(res, result.tokens)
    return res.json({success: true, data: result.user})
}

export function forgotPasswordController(mailer: MailSender)
{
    return async (req: Request, res: Response) => {
        const data = await Service.forgotPasswordService(req.body?.email, userRepository, mailer, config.publicUrl)
        return res.json({success: true, data})
    }
}

export async function resetPasswordController(req: Request, res: Response)
{
    const data = await Service.resetPasswordService(req.body?.token, req.body?.newPassword, userRepository, passwordHasher, refreshTokenRepository)
    clearTokens(res)
    return res.json({success: true, data})
}

function mobileSession(result: Awaited<ReturnType<typeof Service.loginService>>)
{
    return {user: result.user, accessToken: result.tokens.accessToken, refreshToken: result.tokens.refreshToken}
}

export async function mobileLoginController(req: Request, res: Response)
{
    const result = await Service.loginService(req.body?.email, req.body?.password, userRepository, passwordHasher, refreshTokenRepository, generateTokens)
    return res.json({success: true, data: mobileSession(result)})
}

export async function mobileRefreshController(req: Request, res: Response)
{
    const result = await Service.refreshService(req.body?.refreshToken, userRepository, refreshTokenRepository, generateTokens, tokenRevocations)
    return res.json({success: true, data: mobileSession(result)})
}

export async function mobileChangePasswordController(req: Request, res: Response)
{
    const result = await Service.changePasswordService(res.locals.user.id, req.body?.currentPassword, req.body?.newPassword, userRepository, passwordHasher, refreshTokenRepository, generateTokens)
    return res.json({success: true, data: mobileSession(result)})
}

export async function mobileLogoutController(req: Request, res: Response)
{
    const raw = req.body?.refreshToken
    const record = typeof raw === "string" && /^[a-f0-9]{128}$/.test(raw) ? await refreshTokenRepository.findByHash(hashToken(raw)) : null
    if (record)
    {
        await tokenRevocations.revoke(record.familyId)
        await refreshTokenRepository.removeFamily(record.familyId)
    }
    return res.json({success: true, data: null})
}
