import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'

export function localAuth(email: string, password: string)
{
    const sessions = new Map<string, number>()
    const attempts = new Map<string, {count: number, until: number}>()
    const salt = randomBytes(16)
    const passwordHash = password ? scryptSync(password, salt, 32) : null
    const cookieName = "chesslearning_session"

    function send(response: ServerResponse, status: number, data: unknown)
    {
        response.statusCode = status
        response.setHeader("Content-Type", "application/json; charset=utf-8")
        response.setHeader("Cache-Control", "no-store")
        response.end(JSON.stringify(status === 200 ? {success: true, data} : {success: false, message: data}))
    }

    function session(request: IncomingMessage)
    {
        const token = request.headers.cookie?.split(";").map(item => item.trim()).find(item => item.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1)
        if (!token) return null
        const expires = sessions.get(token)
        if (!expires || expires <= Date.now()) { sessions.delete(token); return null }
        return token
    }

    return async (request: IncomingMessage, response: ServerResponse, next: () => void) => {
        const route = (request.url ?? "").split("?")[0].replace(/\/$/, "")
        const user = session(request)

        if (route === "/auth/logged" && request.method === "GET") return send(response, user ? 200 : 401, user ? {email} : "Zaloguj się, aby otworzyć kursy.")

        if (request.method === "POST")
        {
            const origin = request.headers.origin
            if (origin && origin !== `http://${request.headers.host}` && origin !== `https://${request.headers.host}`) return send(response, 403, "Nieprawidłowe źródło żądania.")
        }

        if (route === "/auth/login" && request.method === "POST")
        {
            if (!email || !passwordHash) return send(response, 503, "Logowanie nie zostało skonfigurowane na serwerze.")
            const address = request.socket.remoteAddress ?? "local"
            const previous = attempts.get(address)
            if (previous && previous.until > Date.now() && previous.count >= 10) return send(response, 429, "Za dużo prób. Spróbuj ponownie za minutę.")

            try
            {
                let body = ""
                for await (const chunk of request)
                {
                    body += chunk.toString()
                    if (Buffer.byteLength(body) > 8192) return send(response, 413, "Żądanie jest zbyt duże.")
                }
                const credentials = JSON.parse(body)
                if (typeof credentials.email !== "string" || typeof credentials.password !== "string" || credentials.password.length > 1024) return send(response, 400, "Podaj e-mail i hasło.")
                const matches = timingSafeEqual(scryptSync(credentials.password, salt, 32), passwordHash)

                if (credentials.email.trim().toLowerCase() !== email.toLowerCase() || !matches)
                {
                    attempts.set(address, {count: previous && previous.until > Date.now() ? previous.count + 1 : 1, until: Date.now() + 60000})
                    return send(response, 401, "Nieprawidłowy e-mail lub hasło.")
                }

                attempts.delete(address)
                for (const [token, expiry] of sessions) if (expiry <= Date.now()) sessions.delete(token)
                const token = randomBytes(32).toString("base64url")
                sessions.set(token, Date.now() + 8 * 60 * 60 * 1000)
                response.setHeader("Set-Cookie", `${cookieName}=${token}; HttpOnly; SameSite=Strict; Path=/api; Max-Age=28800`)
                return send(response, 200, {email})
            }
            catch
            {
                return send(response, 400, "Nieprawidłowe dane logowania.")
            }
        }

        if (route === "/auth/logout" && request.method === "POST")
        {
            if (user) sessions.delete(user)
            response.setHeader("Set-Cookie", `${cookieName}=; HttpOnly; SameSite=Strict; Path=/api; Max-Age=0`)
            return send(response, 200, null)
        }

        if (route.startsWith("/auth")) return send(response, 404, "Nie znaleziono zasobu.")
        if (!user) return send(response, 401, "Sesja wygasła. Zaloguj się ponownie.")
        next()
    }
}
