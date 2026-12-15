import { mock } from 'node:test'
import { redis } from '../src/infrastructure/cache/redis.js'

export function redisDouble()
{
    const data=new Map<string,{value:string,expires:number}>()
    const active=(key:string)=>{const entry=data.get(key);return entry&&entry.expires>Date.now()?entry:null}
    Object.defineProperty(redis,'isReady',{configurable:true,value:true})
    const methods=[
        mock.method(redis,'connect',async()=>redis),
        mock.method(redis,'quit',async()=>undefined),
        mock.method(redis,'set',async(key:string,value:string,options:{PX:number})=>{data.set(key,{value,expires:Date.now()+options.PX});return 'OK'}),
        mock.method(redis,'exists',async(key:string)=>active(key)?1:0),
        mock.method(redis,'eval',async(_script:string,options:{keys:string[],arguments:string[]})=>{
            const key=options.keys[0]
            const previous=active(key)
            const count=Number(previous?.value??0)+1
            const expires=previous?.expires??Date.now()+Number(options.arguments[0])
            data.set(key,{value:String(count),expires})
            return [count,expires-Date.now()]
        })
    ]
    return ()=>{for(const method of methods)method.mock.restore();delete(redis as unknown as{isReady?:boolean}).isReady}
}
