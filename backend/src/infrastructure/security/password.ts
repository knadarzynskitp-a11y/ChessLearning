import { scrypt, timingSafeEqual } from 'node:crypto'
import bcrypt from 'bcrypt'
import type { PasswordHasher } from '../../application/ports/authPorts.js'

function derive(password: string, salt: string): Promise<Buffer>
{
    return new Promise((resolve, reject) => {
        scrypt(password, salt, 64, (err, key) => err ? reject(err) : resolve(key))
    })
}

export const passwordHasher: PasswordHasher = {
    async hash(password)
    {
        if (Buffer.byteLength(password) > 72) throw new Error("Hasło jest zbyt długie.")
        return bcrypt.hash(password, 12)
    },
    async compare(password, hash)
    {
        if (!hash.startsWith("scrypt:")) return Buffer.byteLength(password) <= 72 && bcrypt.compare(password, hash)
        const [algorithm, salt, stored] = hash.split(":")
        if (algorithm !== "scrypt" || !salt || !stored || !/^[a-f0-9]{128}$/.test(stored)) return false
        const key = await derive(password, salt)
        return timingSafeEqual(key, Buffer.from(stored, "hex"))
    }
}
