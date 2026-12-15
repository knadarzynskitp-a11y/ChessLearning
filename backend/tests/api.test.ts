import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'
import { createApp } from '../src/presentation/app.js'
import { connectDatabase, disconnectDatabase } from '../src/infrastructure/database/db.js'
import { connectRedis, disconnectRedis, redis } from '../src/infrastructure/cache/redis.js'
import { loadCourseRepository } from '../src/infrastructure/files/courseRepo.js'
import { UserModel } from '../src/infrastructure/database/models/User.js'
import { RefreshTokenModel } from '../src/infrastructure/database/models/RefreshToken.js'
import { createUserService } from '../src/application/use-cases/authServices.js'
import { userRepository } from '../src/infrastructure/database/repositories/authRepo.js'
import { passwordHasher } from '../src/infrastructure/security/password.js'
import { redisDouble } from './redisDouble.js'
import { LessonProgressModel } from '../src/infrastructure/database/models/LessonProgress.js'

const mockRedis=process.env.MOCK_REDIS==='true'
test(`HTTP API: JWT, ${mockRedis?'Redis test double':'Redis'}, zmiana hasła i reset`, {skip: !process.env.MONGODB_TEST_URI || (!process.env.REDIS_TEST_URL&&!mockRedis)}, async t => {
    const uri = process.env.MONGODB_TEST_URI!
    if (!/^\/chesslearning_test_[a-z0-9_-]+$/i.test(new URL(uri).pathname)) throw new Error('Wymagana osobna baza testowa')
    if(!mockRedis)
    {
        const redisUrl = new URL(process.env.REDIS_TEST_URL!)
        if (!/^\/(?:[1-9]|1[0-5])$/.test(redisUrl.pathname)) throw new Error('Redis testowy musi używać osobnej bazy 1–15')
    }
    const restoreRedis=mockRedis?redisDouble():()=>{}
    await connectDatabase(uri)
    await connectRedis()
    const courses = await loadCourseRepository(fileURLToPath(new URL('../data/courses/',import.meta.url)))
    const sent:string[]=[]
    const mailer={configured:()=>true,async sendResetMail(_email:string,link:string){sent.push(link)}}
    const email=`${randomUUID()}@test.example.com`
    const temporary='Tymczasowe-Haslo-2026!'
    const chosen='Moje-Nowe-Haslo-2026!'
    await createUserService(email,temporary,userRepository,passwordHasher)
    const user=(await userRepository.findByEmail(email))!
    const server=createApp(courses,mailer).listen(0,'127.0.0.1')
    await once(server,'listening')
    const address=`http://127.0.0.1:${(server.address() as {port:number}).port}`
    const cookies=new Map<string,string>()
    async function request(route:string,body?:unknown)
    {
        const response=await fetch(address+route,{method:body===undefined?'GET':'POST',headers:{Cookie:[...cookies].map(([key,value])=>`${key}=${value}`).join('; '),...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)})
        for(const header of response.headers.getSetCookie())
        {
            const [key,value]=header.split(';')[0].split('=')
            cookies.set(key,value)
        }
        return response
    }
    try
    {
        await t.test('Pierwsze logowanie wydaje dwa cookies i blokuje kursy',async()=>{
            assert.equal((await request('/api/courses')).status,401)
            const response=await request('/api/auth/login',{email,password:temporary})
            assert.equal(response.status,200)
            assert.equal((await response.json()).data.mustChangePassword,true)
            assert(cookies.get('accessToken')?.includes('.'))
            assert.equal(cookies.get('refreshToken')?.length,128)
            assert.equal((await request('/api/courses')).status,403)
            const headers=response.headers.getSetCookie()
            assert(headers.filter(value=>value.startsWith('accessToken=')||value.startsWith('refreshToken=')).every(value=>value.includes('HttpOnly')&&value.includes('SameSite=Strict')))
        })
        await t.test('Nowe hasło odblokowuje kursy i stare access tokeny przestają działać',async()=>{
            const old=cookies.get('accessToken')!
            assert.equal((await request('/api/auth/change-password',{currentPassword:temporary,newPassword:chosen})).status,200)
            const current=cookies.get('accessToken')!
            cookies.set('accessToken',old)
            assert.equal((await request('/api/courses')).status,401)
            cookies.set('accessToken',current)
            const catalog=await(await request('/api/courses')).json()
            const course=catalog.data.find((item:{lessonCount:number})=>item.lessonCount===319)
            assert(course)
            assert.equal((await request(`/api/courses/${course.id}/lessons/lesson-0001`)).status,200)
        })
        await t.test('Ukończenie jest trwałe, powtórzenie nie tworzy duplikatu, błędna lekcja nie zapisuje postępu', async()=>{
            const catalog=await(await request('/api/courses')).json()
            const courseId=catalog.data[0].id
            const endpoint=`/api/progress/${encodeURIComponent(courseId)}/lesson-0001`
            assert.deepEqual((await(await request('/api/progress')).json()).data,[])
            const first=await request(endpoint,{})
            assert.equal(first.status,200)
            const saved=(await first.json()).data
            assert.deepEqual((await(await request(endpoint,{})).json()).data,saved)
            assert.equal((await request(`/api/progress/${courseId}/nie-ma`,{})).status,404)
            assert.deepEqual((await(await request('/api/progress')).json()).data,[saved])
            assert.equal(await LessonProgressModel.countDocuments({userId:user.id}),1)
        })
        await t.test('Mobile używa Bearer JWT, rotuje refresh i widzi postęp z webu',async()=>{
            async function mobile(path:string,body?:unknown,accessToken?:string)
            {
                return fetch(address+path,{method:body===undefined?'GET':'POST',headers:{...(accessToken?{Authorization:`Bearer ${accessToken}`} : {}),...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)})
            }
            const response=await mobile('/api/auth/mobile/login',{email,password:chosen})
            assert.equal(response.status,200)
            assert.equal(response.headers.getSetCookie().length,0)
            const auth=(await response.json()).data
            assert(auth.accessToken.includes('.'))
            assert.equal(auth.refreshToken.length,128)
            assert.equal((await mobile('/api/courses',undefined,auth.accessToken)).status,200)
            const progress=(await(await mobile('/api/progress',undefined,auth.accessToken)).json()).data
            assert.equal(progress.length,1)
            const refreshed=await mobile('/api/auth/mobile/refresh',{refreshToken:auth.refreshToken})
            assert.equal(refreshed.status,200)
            const next=(await refreshed.json()).data
            assert.notEqual(next.refreshToken,auth.refreshToken)
            assert.equal((await mobile('/api/auth/mobile/logout',{refreshToken:next.refreshToken})).status,200)
            assert.equal((await mobile('/api/courses',undefined,next.accessToken)).status,401)
            assert.equal((await mobile('/api/auth/mobile/refresh',{refreshToken:next.refreshToken})).status,401)
            assert.equal((await request('/api/courses')).status,200)
        })
        await t.test('Wygaśnięty access można odnowić, a refresh nie może być użyty dwa razy',async()=>{
            const oldRefresh=cookies.get('refreshToken')!
            cookies.set('accessToken','expired')
            assert.equal((await request('/api/auth/refresh',{})).status,200)
            const currentRefresh=cookies.get('refreshToken')!
            assert.notEqual(currentRefresh,oldRefresh)
            cookies.set('refreshToken',oldRefresh)
            assert.equal((await request('/api/auth/refresh',{})).status,401)
            cookies.set('refreshToken',currentRefresh)
            assert.equal((await request('/api/auth/refresh',{})).status,401)
        })
        await t.test('Wylogowanie unieważnia access token w Redisie',async()=>{
            await request('/api/auth/login',{email,password:chosen})
            const oldAccess=cookies.get('accessToken')!
            await request('/api/auth/logout',{})
            cookies.set('accessToken',oldAccess)
            assert.equal((await request('/api/auth/logged')).status,401)
        })
        await t.test('Link resetujący działa raz i reset unieważnia poprzednie tokeny',async()=>{
            const known=await(await request('/api/auth/forgot-password',{email})).json()
            const unknown=await(await request('/api/auth/forgot-password',{email:`none-${randomUUID()}@example.com`})).json()
            assert.deepEqual(known,unknown)
            assert.equal(sent.length,1)
            const token=new URLSearchParams(new URL(sent[0]).hash.split('?')[1]).get('token')
            assert.equal((await request('/api/auth/reset-password',{token,newPassword:'Haslo-Po-Resecie-2026!'})).status,200)
            assert.equal((await request('/api/auth/reset-password',{token,newPassword:chosen})).status,400)
        })
        await t.test('Limit resetów działa między dwoma instancjami API',async()=>{
            const second=createApp(courses,mailer).listen(0,'127.0.0.1')
            await once(second,'listening')
            try
            {
                const endpoint=`http://127.0.0.1:${(second.address() as {port:number}).port}/api/auth/forgot-password`
                let status=0
                for(let attempt=0;attempt<6;attempt++)status=(await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:`limit-${randomUUID()}@example.com`})})).status
                assert.equal(status,429)
            }
            finally {await new Promise<void>(resolve=>second.close(()=>resolve()))}
        })
    }
    finally
    {
        await new Promise<void>(resolve=>server.close(()=>resolve()))
        await RefreshTokenModel.deleteMany({userId:user.id})
        await LessonProgressModel.deleteMany({userId:user.id})
        await UserModel.deleteOne({_id:user.id})
        await Promise.all([disconnectDatabase(),disconnectRedis()])
        restoreRedis()
    }
})
