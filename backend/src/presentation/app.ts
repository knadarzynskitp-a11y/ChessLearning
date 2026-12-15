import express from 'express'
import helmet from 'helmet'
import mongoose from 'mongoose'
import type { CourseRepository } from '../application/ports/coursePorts.js'
import { AppError } from '../application/errors/errors.js'
import { config } from '../config.js'
import authRoutes from './routes/authRoutes.js'
import { courseRoutes } from './routes/courseRoutes.js'
import { errorHandler } from './middleware/errorHandler.js'
import type { MailSender } from '../application/ports/authPorts.js'
import { resetMailer } from '../infrastructure/security/nodemailer.js'
import { redis } from '../infrastructure/cache/redis.js'
import { progressRoutes } from './routes/progressRoutes.js'
import { progressRepository } from '../infrastructure/database/repositories/progressRepo.js'

export function createApp(courses: CourseRepository, mailer: MailSender = resetMailer)
{
    const app = express()
    app.disable("x-powered-by")
    app.set("trust proxy", config.trustProxy)
    app.use(helmet({
        strictTransportSecurity: config.production,
        contentSecurityPolicy: {
            directives: {"upgrade-insecure-requests": config.production ? [] : null}
        }
    }))
    app.use((req, res, next) => {
        res.setHeader("Cache-Control", "no-store")
        const origin = req.headers.origin
        if (origin === config.frontendUrl)
        {
            res.setHeader("Access-Control-Allow-Origin", origin)
            res.setHeader("Access-Control-Allow-Credentials", "true")
            res.setHeader("Vary", "Origin")
            res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept, Authorization")
            res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        }
        if (origin && !["GET", "HEAD"].includes(req.method) && origin !== config.frontendUrl && origin !== `${req.protocol}://${req.get("host")}`) throw new AppError("Nieprawidłowe źródło żądania.", 403)
        if (req.method === "OPTIONS") return res.sendStatus(204)
        next()
    })
    app.use(express.json({limit: "16kb"}))
    app.get("/api/health", (req, res) => {
        const ready = mongoose.connection.readyState === 1 && redis.isReady
        return res.status(ready ? 200 : 503).json({success: ready, data: {status: ready ? "ok" : "database-unavailable"}})
    })
    app.use("/api/auth", authRoutes(mailer))
    app.use("/api/courses", courseRoutes(courses))
    app.use("/api/progress", progressRoutes(courses, progressRepository))
    app.use((req, res) => res.status(404).json({success: false, message: "Nie znaleziono zasobu."}))
    app.use(errorHandler)
    return app
}
