import nodemailer from 'nodemailer'
import type { MailSender } from '../../application/ports/authPorts.js'
import { config } from '../../config.js'

export function resetMail(email: string, resetLink: string)
{
    return {
        from: {name: "Chesslearning", address: config.mail.user},
        to: email,
        subject: "Chesslearning — zmiana hasła",
        text: `Otrzymaliśmy prośbę o zmianę hasła do Twojego konta Chesslearning.\n\nUstaw nowe hasło: ${resetLink}\n\nLink jest jednorazowy i ważny przez 15 minut.\n\nJeśli nie wysyłałeś tej prośby, zignoruj wiadomość. Twoje hasło pozostaje bez zmian.`
    }
}

let transporter: ReturnType<typeof nodemailer.createTransport> | null = null

export const resetMailer: MailSender = {
    configured()
    {
        return Boolean(config.mail.user.trim() && config.mail.password.trim())
    },
    async sendResetMail(email, resetLink)
    {
        transporter ??= nodemailer.createTransport({
            service: "gmail",
            auth: {user: config.mail.user, pass: config.mail.password},
            connectionTimeout: 10000,
            greetingTimeout: 10000,
            socketTimeout: 20000,
            disableFileAccess: true,
            disableUrlAccess: true
        })
        await transporter.sendMail(resetMail(email, resetLink))
    }
}
