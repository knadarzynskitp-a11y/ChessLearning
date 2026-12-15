import { test, mock } from 'node:test'
import assert from 'node:assert/strict'
import type { Request, Response } from 'express'
import { redis } from '../src/infrastructure/cache/redis.js'
import { rateLimit } from '../src/presentation/middleware/rateLimit.js'

test('Limiter korzysta z Redis, zwraca Retry-After i blokuje żądania przy niedostępności magazynu',async()=>{
    Object.defineProperty(redis,'isReady',{configurable:true,value:true})
    const evaluation=mock.method(redis,'eval',async()=>[11,30000])
    const headers=new Map<string,unknown>()
    const req={ip:'127.0.0.1'} as Request
    const res={setHeader:(key:string,value:unknown)=>headers.set(key,value)} as unknown as Response
    let allowed=false
    try
    {
        await assert.rejects(()=>rateLimit('unit',10,60000)(req,res,()=>{allowed=true}),{status:429})
        assert.equal(allowed,false)
        assert.equal(headers.get('Retry-After'),30)
        assert.equal(evaluation.mock.calls.length,1)
        evaluation.mock.mockImplementation(async()=>[1,60000])
        await rateLimit('unit',10,60000)(req,res,()=>{allowed=true})
        assert(allowed)
        Object.defineProperty(redis,'isReady',{configurable:true,value:false})
        await assert.rejects(()=>rateLimit('unit',10,60000)(req,res,()=>{}),{status:503})
    }
    finally
    {
        evaluation.mock.restore()
        delete (redis as unknown as {isReady?:boolean}).isReady
    }
})
