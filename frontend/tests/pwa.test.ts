import { test } from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { serviceWorker } from '../dev/pwa.ts'

function worker()
{
    const listeners = new Map<string, (event: any) => void>()
    const deleted: string[] = []
    const stored = new Map<string, unknown>([['/offline.html', 'offline-page'], ['/assets/app.js', 'cached-script']])
    const assets: string[] = []
    let skipped = 0
    let claimed = 0
    let offline = false
    runInNewContext(serviceWorker('new', ['/offline.html', '/assets/app.js']), {
        URL,
        self: {location: {origin: 'https://chess.example'}, clients: {claim: async () => {claimed++}}, skipWaiting: () => {skipped++}, addEventListener: (type: string, callback: (event: any) => void) => listeners.set(type, callback)},
        caches: {
            open: async () => ({addAll: async (items: string[]) => {assets.push(...items)}, match: async (key: string) => stored.get(key), put: async (key: string, value: unknown) => {stored.set(key, value)}}),
            keys: async () => ['chesslearning-static-old', 'chesslearning-static-new', 'another-app'],
            delete: async (key: string) => {deleted.push(key); return true}
        },
        fetch: async () => {if (offline) throw new Error('offline'); return {ok: true, clone: () => 'network-response'}}
    })
    function fetch(path: string, method = 'GET', mode = 'cors')
    {
        let response: Promise<unknown> | undefined
        listeners.get('fetch')!({request: {url: new URL(path, 'https://chess.example').href, method, mode}, respondWith: (value: Promise<unknown>) => {response = value}})
        return response
    }
    return {listeners, deleted, assets, fetch, offline: () => {offline = true}, skipped: () => skipped, claimed: () => claimed}
}

test('PWA nie cacheuje API, operacji zapisu ani obcych domen', () => {
    const app = worker()
    assert.equal(app.fetch('/api/progress'), undefined)
    assert.equal(app.fetch('/api/auth/logged'), undefined)
    assert.equal(app.fetch('/api'), undefined)
    assert.equal(app.fetch('/assets/app.js', 'POST'), undefined)
    assert.equal(app.fetch('https://other.example/assets/app.js'), undefined)
})

test('PWA używa cache zasobów i pokazuje stronę offline przy braku sieci', async () => {
    const app = worker()
    app.offline()
    assert.equal(await app.fetch('/assets/app.js'), 'cached-script')
    assert.equal(await app.fetch('/', 'GET', 'navigate'), 'offline-page')
})

test('Nowa wersja czeka na zgodę i usuwa tylko stare cache Chesslearning', async () => {
    const app = worker()
    let task: Promise<unknown> | undefined
    app.listeners.get('install')!({waitUntil: (value: Promise<unknown>) => {task = value}})
    await task
    assert.deepEqual(app.assets, ['/offline.html', '/assets/app.js'])
    assert.equal(app.skipped(), 0)
    app.listeners.get('message')!({data: {type: 'SKIP_WAITING'}})
    assert.equal(app.skipped(), 1)
    app.listeners.get('activate')!({waitUntil: (value: Promise<unknown>) => {task = value}})
    await task
    assert.deepEqual(app.deleted, ['chesslearning-static-old'])
    assert.equal(app.claimed(), 1)
})
