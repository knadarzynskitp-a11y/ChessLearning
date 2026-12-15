import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { connectDatabase, disconnectDatabase } from '../src/infrastructure/database/db.js'
import { LessonProgressModel } from '../src/infrastructure/database/models/LessonProgress.js'
import { progressRepository } from '../src/infrastructure/database/repositories/progressRepo.js'

test('MongoDB: postęp jest przypisany do konta i kursu, a równoległe ukończenia są idempotentne', {skip: !process.env.MONGODB_TEST_URI}, async () => {
    const uri = process.env.MONGODB_TEST_URI!
    if (!/^\/chesslearning_test_[a-z0-9_-]+$/i.test(new URL(uri).pathname)) throw new Error('Wymagana osobna baza testowa')
    const first = randomBytes(12).toString('hex')
    const second = randomBytes(12).toString('hex')
    await connectDatabase(uri)
    await LessonProgressModel.init()
    try
    {
        const results = await Promise.all(Array.from({length: 6}, () => progressRepository.complete(first, 'course-a', 'lesson-1')))
        assert(results.every(item => item.completedAt === results[0].completedAt))
        assert.equal(await LessonProgressModel.countDocuments({userId: first}), 1)
        assert.deepEqual(await progressRepository.list(second), [])
        await progressRepository.complete(second, 'course-a', 'lesson-2')
        await progressRepository.complete(first, 'course-b', 'lesson-1')
        assert.equal((await progressRepository.list(first)).length, 2)
        assert.deepEqual((await progressRepository.list(second)).map(item => item.lessonId), ['lesson-2'])
        const repeated = await progressRepository.complete(first, 'course-a', 'lesson-1')
        assert.equal(repeated.completedAt, results[0].completedAt)
    }
    finally
    {
        await LessonProgressModel.deleteMany({userId: {$in: [first, second]}})
        await disconnectDatabase()
    }
})
