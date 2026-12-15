import { createClient } from 'redis'
import type { TokenRevocations } from '../../application/ports/authPorts.js'
import { config } from '../../config.js'
import { refreshDuration, accessDuration } from '../security/jwt.js'

export const redis = createClient({url: config.redisUrl, disableOfflineQueue: true, socket: {connectTimeout: 5000}})
redis.on("error", () => console.error("Połączenie z Redis jest niedostępne."))

export async function connectRedis()
{
    await redis.connect()
}

export async function disconnectRedis()
{
    if (redis.isReady) await redis.quit()
    else if (redis.isOpen) redis.destroy()
}

export const tokenRevocations: TokenRevocations = {
    async revoke(familyId)
    {
        await redis.set(`chesslearning:revoked:${familyId}`, "1", {PX: refreshDuration + accessDuration})
    },
    async revoked(familyId)
    {
        return await redis.exists(`chesslearning:revoked:${familyId}`) === 1
    }
}
