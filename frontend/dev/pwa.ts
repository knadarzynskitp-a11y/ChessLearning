import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'

export function serviceWorker(version: string, assets: string[])
{
    return `const CACHE = ${JSON.stringify(`chesslearning-static-${version}`)}
const ASSETS = ${JSON.stringify(assets)}
self.addEventListener("install", event => {
    event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)))
})
self.addEventListener("message", event => {
    if (event.data?.type === "SKIP_WAITING") self.skipWaiting()
})
self.addEventListener("activate", event => {
    event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("chesslearning-static-") && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()))
})
self.addEventListener("fetch", event => {
    const url = new URL(event.request.url)
    if (event.request.method !== "GET" || url.origin !== self.location.origin || url.pathname === "/api" || url.pathname.startsWith("/api/")) return
    if (event.request.mode === "navigate") {
        event.respondWith(fetch(event.request).catch(() => caches.open(CACHE).then(cache => cache.match("/offline.html"))))
        return
    }
    if (!ASSETS.includes(url.pathname)) return
    event.respondWith(caches.open(CACHE).then(async cache => {
        const saved = await cache.match(url.pathname)
        if (saved) return saved
        const response = await fetch(event.request)
        if (response.ok) await cache.put(url.pathname, response.clone())
        return response
    }))
})
`
}

function listFiles(directory: string, prefix = ""): string[]
{
    return readdirSync(directory, {withFileTypes: true}).flatMap(item => item.isDirectory() ? listFiles(join(directory, item.name), `${prefix}${item.name}/`) : [`${prefix}${item.name}`])
}

export function pwa(): Plugin
{
    let publicDirectory = ""
    return {
        name: "chesslearning-pwa",
        apply: "build",
        enforce: "post",
        configResolved(config) {publicDirectory = config.publicDir},
        generateBundle(_, bundle)
        {
            const files = listFiles(publicDirectory).sort()
            const hash = createHash("sha256")
            for (const [name, output] of Object.entries(bundle).sort(([first], [second]) => first.localeCompare(second))) hash.update(name).update(output.type === "chunk" ? output.code : output.source)
            for (const file of files) hash.update(file).update(readFileSync(join(publicDirectory, file)))
            const assets = [...Object.keys(bundle).filter(file => /\.(js|css)$/.test(file)), ...files].map(file => `/${file}`)
            this.emitFile({type: "asset", fileName: "sw.js", source: serviceWorker(hash.digest("hex").slice(0, 16), assets)})
        }
    }
}
