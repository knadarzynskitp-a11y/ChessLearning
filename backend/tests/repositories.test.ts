import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { connectDatabase, disconnectDatabase } from '../src/infrastructure/database/db.js'
import { userRepository as users, refreshTokenRepository as tokens } from '../src/infrastructure/database/repositories/authRepo.js'
import { UserModel } from '../src/infrastructure/database/models/User.js'
import { RefreshTokenModel } from '../src/infrastructure/database/models/RefreshToken.js'
import { hashToken } from '../src/infrastructure/security/jwt.js'

test('MongoDB: atomowe zużycie refreshu, resetu i wersjonowanie hasła', {skip:!process.env.MONGODB_TEST_URI}, async()=>{
    const uri=process.env.MONGODB_TEST_URI!
    if(!/^\/chesslearning_test_[a-z0-9_-]+$/i.test(new URL(uri).pathname))throw Error('Wymagana osobna baza testowa')
    await connectDatabase(uri)
    const email=`${randomUUID()}@test.example.com`
    const user=await users.create(email,'hash-tymczasowy')
    try
    {
        assert.equal(user.mustChangePassword,true)
        const familyId=randomUUID()
        const tokenHash=hashToken(randomBytes(64).toString('hex'))
        await tokens.create({userId:user.id,tokenHash,familyId,passwordVersion:0,expiresAt:new Date(Date.now()+60000)})
        const consumed=await Promise.all([tokens.consume(tokenHash),tokens.consume(tokenHash)])
        assert.equal(consumed.filter(Boolean).length,1)
        assert((await tokens.findByHash(tokenHash))?.usedAt)
        const resetHash=hashToken(randomBytes(32).toString('base64url'))
        assert(await users.issueReset(user.id,0,resetHash,new Date(Date.now()+60000)))
        const reset=await Promise.all([users.resetPassword(resetHash,'nowy-hash'),users.resetPassword(resetHash,'inny-hash')])
        assert.equal(reset.filter(Boolean).length,1)
        const updated=(await users.findById(user.id))!
        assert.equal(updated.passwordVersion,1)
        assert.equal(updated.mustChangePassword,false)
        assert.equal(await users.changePassword(user.id,0,'spóźniona-zmiana'),null)
        assert.equal(await users.issueReset(user.id,0,'spóźniony-reset',new Date(Date.now()+60000)),false)
        assert.equal(await users.findByResetToken(resetHash),null)
        await UserModel.collection.updateOne({_id:new UserModel({_id:user.id})._id},{$unset:{mustChangePassword:1,passwordVersion:1}})
        const legacy=(await users.findById(user.id))!
        assert.equal(legacy.mustChangePassword,true)
        assert.equal(legacy.passwordVersion,0)
        assert.equal((await users.changePassword(user.id,0,'nowy-hash-legacy'))?.passwordVersion,1)
        const expired=hashToken('expired')
        await users.issueReset(user.id,1,expired,new Date(Date.now()-1000))
        assert.equal(await users.findByResetToken(expired),null)
        assert.equal(await users.resetPassword(expired,'hash'),null)
    }
    finally
    {
        await tokens.removeForUser(user.id)
        await UserModel.deleteOne({_id:user.id})
        await disconnectDatabase()
    }
})
