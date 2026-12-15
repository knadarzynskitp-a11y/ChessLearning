import { test } from 'node:test'
import assert from 'node:assert/strict'
import jwt from 'jsonwebtoken'
import nodemailer from 'nodemailer'
import { scryptSync } from 'node:crypto'
import { passwordHasher } from '../src/infrastructure/security/password.js'
import * as Service from '../src/application/use-cases/authServices.js'
import { generateTokens, verifyToken, hashToken } from '../src/infrastructure/security/jwt.js'
import { config } from '../src/config.js'
import { resetMail, resetMailer } from '../src/infrastructure/security/nodemailer.js'
import { repositories } from './helpers.js'

const email = 'student@example.com'
const temporary = 'Tymczasowe-Haslo-2026!'
const chosen = 'Moje-Nowe-Haslo-2026!'

test('Hasła bcrypt mają osobne sole; poprzednie hashe scrypt nadal działają', async () => {
    const first = await passwordHasher.hash(temporary)
    const second = await passwordHasher.hash(temporary)
    assert(first.startsWith('$2b$'))
    assert.notEqual(first, second)
    assert(await passwordHasher.compare(temporary, first))
    assert.equal(await passwordHasher.compare('inne-haslo', first), false)
    const salt = 'legacy-salt'
    const legacy = `scrypt:${salt}:${scryptSync(temporary, salt, 64).toString('hex')}`
    assert(await passwordHasher.compare(temporary, legacy))
    assert.equal(await passwordHasher.compare('a'.repeat(73), first), false)
})

test('Logowanie wydaje JWT access i losowy refresh, a w repozytorium pozostawia hash', async () => {
    const r = repositories()
    await Service.createUserService(email, temporary, r.users, passwordHasher)
    const result = await Service.loginService(email, temporary, r.users, passwordHasher, r.refreshTokens, generateTokens)
    assert.deepEqual(result.user, {email, mustChangePassword: true})
    const payload = jwt.decode(result.tokens.accessToken) as jwt.JwtPayload
    assert.equal(payload.exp! - payload.iat!, 900)
    assert.equal(verifyToken(result.tokens.accessToken).userId, '507f1f77bcf86cd799439011')
    assert.equal(result.tokens.refreshToken.length, 128)
    assert.equal(r.records.get(result.tokens.tokenHash)?.passwordVersion, 0)
    assert.notEqual(result.tokens.tokenHash, result.tokens.refreshToken)
    assert.equal(result.tokens.expiresAt.getTime() - Date.now() > 89 * 24 * 60 * 60 * 1000, true)
    await assert.rejects(() => Service.loginService({$ne:null}, temporary, r.users, passwordHasher, r.refreshTokens, generateTokens))
    await assert.rejects(() => Service.loginService(email, 'błędne', r.users, passwordHasher, r.refreshTokens, generateTokens), {status:401})
})

test('Refresh jest rotowany; ponowne użycie starego tokenu unieważnia rodzinę', async () => {
    const r = repositories()
    await Service.createUserService(email, temporary, r.users, passwordHasher)
    const first = await Service.loginService(email, temporary, r.users, passwordHasher, r.refreshTokens, generateTokens)
    const second = await Service.refreshService(first.tokens.refreshToken, r.users, r.refreshTokens, generateTokens, r.revocations)
    assert.notEqual(second.tokens.refreshToken, first.tokens.refreshToken)
    assert.equal(second.tokens.familyId, first.tokens.familyId)
    await assert.rejects(() => Service.refreshService(first.tokens.refreshToken, r.users, r.refreshTokens, generateTokens, r.revocations), {status:401})
    assert(await r.revocations.revoked(second.tokens.familyId))
    await assert.rejects(() => Service.refreshService(second.tokens.refreshToken, r.users, r.refreshTokens, generateTokens, r.revocations), {status:401})
})

test('Zmiana hasła weryfikuje stare hasło, podnosi wersję i unieważnia stare refreshe', async () => {
    const r = repositories()
    await Service.createUserService(email, temporary, r.users, passwordHasher)
    const first = await Service.loginService(email, temporary, r.users, passwordHasher, r.refreshTokens, generateTokens)
    await assert.rejects(() => Service.changePasswordService('507f1f77bcf86cd799439011', 'błędne', chosen, r.users, passwordHasher, r.refreshTokens, generateTokens))
    await assert.rejects(() => Service.changePasswordService('507f1f77bcf86cd799439011', temporary, temporary, r.users, passwordHasher, r.refreshTokens, generateTokens))
    const result = await Service.changePasswordService('507f1f77bcf86cd799439011', temporary, chosen, r.users, passwordHasher, r.refreshTokens, generateTokens)
    assert.equal(result.user.mustChangePassword, false)
    assert.equal(verifyToken(result.tokens.accessToken).passwordVersion, 1)
    assert.equal(verifyToken(first.tokens.accessToken).passwordVersion, 0)
    assert.equal(r.records.size, 1)
    await assert.rejects(() => Service.refreshService(first.tokens.refreshToken, r.users, r.refreshTokens, generateTokens, r.revocations), {status:401})
    await assert.rejects(() => Service.loginService(email, temporary, r.users, passwordHasher, r.refreshTokens, generateTokens), {status:401})
})

test('Reset nie ujawnia istnienia konta, a link jest jednorazowy i usuwa stare refreshe', async () => {
    const r = repositories()
    const sent: {email:string, link:string}[] = []
    const mailer = {configured:()=>true, async sendResetMail(email:string, link:string) {sent.push({email,link})}}
    await Service.createUserService(email, temporary, r.users, passwordHasher)
    const login = await Service.loginService(email, temporary, r.users, passwordHasher, r.refreshTokens, generateTokens)
    const known = await Service.forgotPasswordService(email, r.users, mailer, 'https://chess.example.com')
    const unknown = await Service.forgotPasswordService('brak@example.com', r.users, mailer, 'https://chess.example.com')
    assert.deepEqual(known, unknown)
    assert.equal(sent.length, 1)
    const link = new URL(sent[0].link)
    assert.equal(link.origin, 'https://chess.example.com')
    const token = new URLSearchParams(link.hash.split('?')[1]).get('token')!
    assert.equal(token.length, 43)
    await Service.resetPasswordService(token, chosen, r.users, passwordHasher, r.refreshTokens)
    await assert.rejects(() => Service.resetPasswordService(token, 'Jeszcze-Inne-Haslo-2026!', r.users, passwordHasher, r.refreshTokens))
    await assert.rejects(() => Service.refreshService(login.tokens.refreshToken, r.users, r.refreshTokens, generateTokens, r.revocations), {status:401})
    assert.equal((await r.users.findByEmail(email))?.mustChangePassword, false)
})

test('Reset odrzuca token wygasły, a nowa prośba zastępuje poprzedni link', async () => {
    const r = repositories()
    await Service.createUserService(email, temporary, r.users, passwordHasher)
    const user = (await r.users.findByEmail(email))!
    const token = 'a'.repeat(43)
    await r.users.issueReset(user.id, 0, hashToken(token), new Date(Date.now()-1000))
    await assert.rejects(() => Service.resetPasswordService(token, chosen, r.users, passwordHasher, r.refreshTokens))
    const links:string[] = []
    const mailer = {configured:()=>true, async sendResetMail(_email:string, link:string) {links.push(link)}}
    await Service.forgotPasswordService(email, r.users, mailer, config.publicUrl)
    await Service.forgotPasswordService(email, r.users, mailer, config.publicUrl)
    const tokens = links.map(link=>new URLSearchParams(new URL(link).hash.split('?')[1]).get('token')!)
    assert.notEqual(tokens[0],tokens[1])
    await assert.rejects(() => Service.resetPasswordService(tokens[0], chosen, r.users, passwordHasher, r.refreshTokens))
    await Service.resetPasswordService(tokens[1], chosen, r.users, passwordHasher, r.refreshTokens)
})

test('JWT odrzuca zmianę podpisu, inny algorytm i token wygasły', async () => {
    const r = repositories()
    const user = await r.users.create(email, 'hash')
    const token = generateTokens.generateTokens(user).accessToken
    assert.throws(()=>verifyToken(token+'tampered'), {status:401})
    const payload = {user_id:user.id,passwordVersion:0,familyId:'family'}
    assert.throws(()=>verifyToken(jwt.sign(payload,config.jwtSecret,{algorithm:'HS512',issuer:'chesslearning-api',audience:'chesslearning'})),{status:401})
    assert.throws(()=>verifyToken(jwt.sign(payload,config.jwtSecret,{algorithm:'HS256',expiresIn:-1,issuer:'chesslearning-api',audience:'chesslearning'})),{status:401})
})

test('Nodemailer przygotowuje polską wiadomość bez wysyłania jej do zewnętrznego SMTP', async () => {
    const link = 'https://chess.example.com/#/reset-password?token='+ 'a'.repeat(43)
    assert(resetMailer.configured())
    const message = resetMail(email, link)
    assert(message.text.includes(link))
    assert(message.text.includes('15 minut'))
    const transport = nodemailer.createTransport({streamTransport:true,buffer:true})
    const result = await transport.sendMail(message)
    assert(result.envelope.to.includes(email))
    assert.equal(result.envelope.from, config.mail.user)
    assert(Buffer.isBuffer(result.message))
})

