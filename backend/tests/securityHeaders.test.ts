import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createApp } from '../src/presentation/app.js'
import { config } from '../src/config.js'

const courses = {list: () => [], findById: () => null}

test('Helmet zabezpiecza odpowiedzi API, błędy JSON i preflight CORS', async () => {
    const app = createApp(courses)
    const server = app.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const address = `http://127.0.0.1:${(server.address() as {port: number}).port}`

    try
    {
        const responses = [
            await fetch(address + '/api/nie-ma'),
            await fetch(address + '/api/auth/login', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{'}),
            await fetch(address + '/api/auth/login', {method: 'OPTIONS', headers: {Origin: config.frontendUrl}})
        ]
        assert.deepEqual(responses.map(response => response.status), [404, 400, 204])
        for (const response of responses)
        {
            assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
            assert.equal(response.headers.get('x-frame-options'), 'SAMEORIGIN')
            assert.equal(response.headers.get('referrer-policy'), 'no-referrer')
            assert.equal(response.headers.get('x-powered-by'), null)
            assert(response.headers.get('content-security-policy')?.includes("object-src 'none'"))
            assert.equal(response.headers.get('strict-transport-security'), null)
            assert(!response.headers.get('content-security-policy')?.includes('upgrade-insecure-requests'))
            assert.equal(response.headers.get('cache-control'), 'no-store')
        }
        assert.equal(responses[2].headers.get('access-control-allow-origin'), config.frontendUrl)
        assert.equal(responses[2].headers.get('access-control-allow-credentials'), 'true')
    }
    finally
    {
        server.closeIdleConnections()
        await new Promise<void>(resolve => server.close(() => resolve()))
    }
})

test('W trybie produkcyjnym Helmet włącza HSTS i upgrade-insecure-requests', async () => {
    const previous = config.production
    config.production = true
    const app = createApp(courses)
    config.production = previous
    const server = app.listen(0, '127.0.0.1')
    await once(server, 'listening')
    try
    {
        const response = await fetch(`http://127.0.0.1:${(server.address() as {port: number}).port}/api/nie-ma`)
        assert(response.headers.get('strict-transport-security')?.includes('max-age='))
        assert(response.headers.get('content-security-policy')?.includes('upgrade-insecure-requests'))
    }
    finally
    {
        server.closeIdleConnections()
        await new Promise<void>(resolve => server.close(() => resolve()))
    }
})
