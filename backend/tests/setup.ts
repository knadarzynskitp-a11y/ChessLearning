import { randomBytes } from 'node:crypto'

process.env.JWT_SECRET = randomBytes(48).toString("hex")
process.env.USER_EMAIL = "test@chesslearning.local"
process.env.USER_PASS = "test-app-password"
process.env.NODE_ENV = "test"
if (process.env.REDIS_TEST_URL) process.env.REDIS_URL = process.env.REDIS_TEST_URL
