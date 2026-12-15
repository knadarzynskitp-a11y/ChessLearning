import { fileURLToPath } from 'node:url'
import { createApp } from './presentation/app.js'
import { config } from './config.js'
import { connectDatabase, disconnectDatabase } from './infrastructure/database/db.js'
import { loadCourseRepository } from './infrastructure/files/courseRepo.js'
import { bootstrapAccount } from './application/use-cases/bootstrapAccount.js'
import { connectRedis, disconnectRedis } from './infrastructure/cache/redis.js'
import { resetMailer } from './infrastructure/security/nodemailer.js'

try
{
    if (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535) throw new Error("Nieprawidłowy PORT w konfiguracji.")
    if (Buffer.byteLength(config.jwtSecret) < 32) throw new Error("Ustaw JWT_SECRET o długości co najmniej 32 bajtów.")
    if (!Number.isInteger(config.trustProxy) || config.trustProxy < 0 || config.trustProxy > 10) throw new Error("Nieprawidłowe TRUST_PROXY w konfiguracji.")
    const publicUrl = new URL(config.publicUrl)
    if (!["http:", "https:"].includes(publicUrl.protocol) || publicUrl.username || publicUrl.password) throw new Error("Nieprawidłowy PUBLIC_APP_URL.")
    if (config.production && (publicUrl.protocol !== "https:" || !resetMailer.configured())) throw new Error("W produkcji ustaw PUBLIC_APP_URL z HTTPS oraz USER_EMAIL i USER_PASS.")
    const courses = await loadCourseRepository(fileURLToPath(new URL("../data/courses/", import.meta.url)))
    await connectDatabase(config.mongoUri)
    await connectRedis()
    await bootstrapAccount(config.adminEmail, config.adminPassword)
    const server = createApp(courses).listen(config.port, config.host, () => {
        console.log(`Chesslearning API: http://${config.host}:${config.port}/api`)
    })

    async function shutdown()
    {
        server.close(async () => {
            await Promise.all([disconnectDatabase(), disconnectRedis()])
        })
        server.closeIdleConnections()
    }

    server.on("error", async err => {
        console.error("Nie udało się uruchomić serwera:", err.message)
        await Promise.all([disconnectDatabase(), disconnectRedis()])
        process.exitCode = 1
    })
    process.once("SIGINT", shutdown)
    process.once("SIGTERM", shutdown)
}
catch (err)
{
    console.error("Nie udało się uruchomić backendu:", err instanceof Error ? err.message : "Nieznany błąd")
    await Promise.all([disconnectDatabase(), disconnectRedis()])
    process.exitCode = 1
}
