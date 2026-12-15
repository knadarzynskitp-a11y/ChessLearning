import { Router } from 'express'
import * as Controllers from '../controllers/authControllers.js'
import { requireAuth } from '../middleware/requireAuth.js'
import { rateLimit, emailKey } from '../middleware/rateLimit.js'
import type { MailSender } from '../../application/ports/authPorts.js'

export default function authRoutes(mailer: MailSender)
{
    const router = Router()
    const minute = 60000
    router.post("/mobile/login", rateLimit("login-ip", 10, minute), rateLimit("login-email", 10, 15 * minute, emailKey), Controllers.mobileLoginController)
    router.post("/mobile/refresh", rateLimit("refresh-ip", 60, minute), Controllers.mobileRefreshController)
    router.post("/mobile/logout", rateLimit("mobile-logout-ip", 60, minute), Controllers.mobileLogoutController)
    router.post("/mobile/change-password", requireAuth, rateLimit("change-user", 5, 15 * minute, (req, res) => res.locals.user.id), Controllers.mobileChangePasswordController)
    router.post("/login", rateLimit("login-ip", 10, minute), rateLimit("login-email", 10, 15 * minute, emailKey), Controllers.loginController)
    router.post("/refresh", rateLimit("refresh-ip", 60, minute), Controllers.refreshController)
    router.get("/logged", requireAuth, Controllers.loggedController)
    router.post("/logout", Controllers.logoutController)
    router.post("/change-password", requireAuth, rateLimit("change-user", 5, 15 * minute, (req, res) => res.locals.user.id), Controllers.changePasswordController)
    router.post("/forgot-password", rateLimit("forgot-ip", 5, 15 * minute), rateLimit("forgot-email", 3, 60 * minute, emailKey), Controllers.forgotPasswordController(mailer))
    router.post("/reset-password", rateLimit("reset-ip", 10, 15 * minute), Controllers.resetPasswordController)
    return router
}
