import type { Request, Response, NextFunction } from 'express'
import { AppError } from '../../application/errors/errors.js'

export function errorHandler(err: unknown, req: Request, res: Response, next: NextFunction)
{
    if (res.headersSent) return next(err)
    if (err instanceof AppError) return res.status(err.status).json({success: false, message: err.message, ...(err.code ? {code: err.code} : {})})
    if (err instanceof URIError) return res.status(400).json({success: false, message: "Nieprawidłowy adres żądania."})
    const details = err as {type?: string, code?: number}
    if (details?.type === "entity.parse.failed") return res.status(400).json({success: false, message: "Nieprawidłowy JSON w żądaniu."})
    if (details?.type === "entity.too.large") return res.status(413).json({success: false, message: "Żądanie jest zbyt duże."})
    if (details?.code === 11000) return res.status(409).json({success: false, message: "Ten wpis już istnieje."})
    console.error("Błąd serwera:", err instanceof Error ? err.name : "UnknownError")
    return res.status(500).json({success: false, message: "Wystąpił błąd serwera. Spróbuj ponownie."})
}
