export const config = {
    port: Number(process.env.PORT ?? 3000),
    host: process.env.HOST ?? "127.0.0.1",
    mongoUri: process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/chesslearning",
    redisUrl: process.env.REDIS_URL ?? "redis://127.0.0.1:6379",
    jwtSecret: process.env.JWT_SECRET ?? "",
    frontendUrl: process.env.FRONTEND_URL ?? "http://127.0.0.1:5173",
    publicUrl: process.env.PUBLIC_APP_URL ?? process.env.FRONTEND_URL ?? "http://127.0.0.1:5173",
    trustProxy: Number(process.env.TRUST_PROXY ?? 0),
    production: process.env.NODE_ENV === "production",
    adminEmail: process.env.ADMIN_EMAIL ?? "",
    adminPassword: process.env.ADMIN_PASSWORD ?? "",
    mail: {
        user: process.env.USER_EMAIL ?? "",
        password: process.env.USER_PASS ?? ""
    }
}
