import { randomBytes } from 'node:crypto'
import type { UserRepository, RefreshTokenRepository, PasswordHasher, MailSender, TokenGenerator, TokenRevocations } from '../ports/authPorts.js'
import type { User } from '../../domain/entities/User.js'
import { AppError } from '../errors/errors.js'
import { hashToken } from '../../infrastructure/security/jwt.js'

function credentials(email: unknown, password: unknown)
{
    if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password || email.length > 254 || password.length > 1024) throw new AppError("Podaj prawidłowy e-mail i hasło.")
    return {email: email.trim().toLowerCase(), password}
}

function newPassword(value: unknown): asserts value is string
{
    if (typeof value !== "string" || value.length < 12) throw new AppError("Nowe hasło musi mieć co najmniej 12 znaków.")
    if (Buffer.byteLength(value) > 72) throw new AppError("Hasło jest zbyt długie. Wybierz krótsze hasło.")
}

async function issueTokens(user: User, refreshTokens: RefreshTokenRepository, tokens: TokenGenerator, familyId?: string)
{
    const result = tokens.generateTokens(user, familyId)
    await refreshTokens.create({userId: user.id, tokenHash: result.tokenHash, familyId: result.familyId, passwordVersion: user.passwordVersion, expiresAt: result.expiresAt})
    return {tokens: result, user: {email: user.email, mustChangePassword: user.mustChangePassword}}
}

export async function loginService(email: unknown, password: unknown, users: UserRepository, passwords: PasswordHasher, refreshTokens: RefreshTokenRepository, tokens: TokenGenerator)
{
    const input = credentials(email, password)
    const user = await users.findByEmail(input.email)
    const valid = await passwords.compare(input.password, user?.passwordHash ?? "$2b$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW")
    if (!user || !valid) throw new AppError("Nieprawidłowy e-mail lub hasło.", 401)
    return issueTokens(user, refreshTokens, tokens)
}

export async function createUserService(email: unknown, password: unknown, users: UserRepository, passwords: PasswordHasher)
{
    const input = credentials(email, password)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) throw new AppError("Podaj prawidłowy adres e-mail.")
    newPassword(input.password)
    if (await users.findByEmail(input.email)) throw new AppError("Konto o tym adresie już istnieje.", 409)
    const user = await users.create(input.email, await passwords.hash(input.password))
    return {email: user.email}
}

export async function refreshService(refreshToken: unknown, users: UserRepository, refreshTokens: RefreshTokenRepository, tokens: TokenGenerator, revocations: TokenRevocations)
{
    if (typeof refreshToken !== "string" || !/^[a-f0-9]{128}$/.test(refreshToken)) throw new AppError("Zaloguj się ponownie.", 401)
    const tokenHash = hashToken(refreshToken)
    const record = await refreshTokens.consume(tokenHash)
    if (!record)
    {
        const previous = await refreshTokens.findByHash(tokenHash)
        if (previous?.usedAt)
        {
            await revocations.revoke(previous.familyId)
            await refreshTokens.removeFamily(previous.familyId)
        }
        throw new AppError("Zaloguj się ponownie.", 401)
    }
    if (await revocations.revoked(record.familyId)) throw new AppError("Zaloguj się ponownie.", 401)
    const user = await users.findById(record.userId)
    if (!user || user.passwordVersion !== record.passwordVersion) throw new AppError("Zaloguj się ponownie.", 401)
    const result = await issueTokens(user, refreshTokens, tokens, record.familyId)
    if (await revocations.revoked(record.familyId))
    {
        await refreshTokens.removeFamily(record.familyId)
        throw new AppError("Zaloguj się ponownie.", 401)
    }
    return result
}

export async function changePasswordService(userId: string, currentPassword: unknown, password: unknown, users: UserRepository, passwords: PasswordHasher, refreshTokens: RefreshTokenRepository, tokens: TokenGenerator)
{
    newPassword(password)
    if (typeof currentPassword !== "string" || !currentPassword || currentPassword.length > 1024) throw new AppError("Podaj obecne hasło.")
    const user = await users.findById(userId)
    if (!user || !await passwords.compare(currentPassword, user.passwordHash)) throw new AppError("Obecne hasło jest nieprawidłowe.")
    if (await passwords.compare(password, user.passwordHash)) throw new AppError("Nowe hasło musi różnić się od obecnego.")
    const updated = await users.changePassword(user.id, user.passwordVersion, await passwords.hash(password))
    if (!updated) throw new AppError("Hasło zostało już zmienione. Zaloguj się ponownie.", 401)
    await refreshTokens.removeForUser(user.id)
    return issueTokens(updated, refreshTokens, tokens)
}

export async function forgotPasswordService(email: unknown, users: UserRepository, mailer: MailSender, publicUrl: string)
{
    if (typeof email !== "string" || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) throw new AppError("Podaj prawidłowy adres e-mail.")
    if (!mailer.configured()) throw new AppError("Wysyłka wiadomości nie jest jeszcze skonfigurowana. Spróbuj później.", 503)
    const started = Date.now()
    const user = await users.findByEmail(email.trim().toLowerCase())
    if (user)
    {
        const token = randomBytes(32).toString("base64url")
        const tokenHash = hashToken(token)
        const issued = await users.issueReset(user.id, user.passwordVersion, tokenHash, new Date(Date.now() + 15 * 60 * 1000))
        if (issued)
        {
            const link = new URL(publicUrl)
            link.hash = `/reset-password?token=${token}`
            void Promise.resolve().then(() => mailer.sendResetMail(user.email, link.toString())).catch(async err => {
                console.error("Nie udało się dostarczyć wiadomości resetującej hasło.", (err as {code?: string})?.code ?? "UNKNOWN")
                await users.removeReset(tokenHash).catch(() => console.error("Nie udało się unieważnić niedostarczonego resetu."))
            })
        }
    }
    await new Promise(resolve => setTimeout(resolve, Math.max(0, 250 - (Date.now() - started))))
    return {message: "Jeśli konto z tym adresem istnieje, otrzymasz wiadomość z linkiem do zmiany hasła."}
}

export async function resetPasswordService(token: unknown, password: unknown, users: UserRepository, passwords: PasswordHasher, refreshTokens: RefreshTokenRepository)
{
    if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw new AppError("Link jest nieprawidłowy lub wygasł. Poproś o nowy.")
    newPassword(password)
    const tokenHash = hashToken(token)
    const user = await users.findByResetToken(tokenHash)
    if (!user) throw new AppError("Link jest nieprawidłowy lub wygasł. Poproś o nowy.")
    if (await passwords.compare(password, user.passwordHash)) throw new AppError("Nowe hasło musi różnić się od obecnego.")
    const updated = await users.resetPassword(tokenHash, await passwords.hash(password))
    if (!updated) throw new AppError("Link jest nieprawidłowy lub został już użyty. Poproś o nowy.")
    await refreshTokens.removeForUser(updated.id)
    return {message: "Hasło zostało zmienione. Zaloguj się nowym hasłem."}
}
