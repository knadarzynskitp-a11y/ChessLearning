import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { courseApi } from './dev/courseApi.ts'
import { pwa } from './dev/pwa.ts'

export default defineConfig(({mode}) => {
    const env = loadEnv(mode, process.cwd(), "")
    const apiTarget = env.API_TARGET

    return {
        plugins: apiTarget ? [react(), pwa()] : [react(), courseApi(env.DEV_LOGIN_EMAIL ?? "", env.DEV_LOGIN_PASSWORD ?? ""), pwa()],
        server: {
            host: "127.0.0.1",
            port: 5173,
            strictPort: true,
            proxy: apiTarget ? {
                "/api": {
                    target: apiTarget,
                    changeOrigin: true,
                    xfwd: true
                }
            } : undefined
        }
    }
})
