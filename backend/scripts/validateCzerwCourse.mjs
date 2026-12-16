import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createRequire} from 'node:module'
import {subcourses, readPgn, splitRecords, cleanComments} from './importCzerwCourse.mjs'

const require = createRequire(new URL('../../frontend/package.json', import.meta.url))
const {Chess} = require('chess.js')
const course = JSON.parse(readFileSync(new URL('../data/courses/czerw.pl.json', import.meta.url), 'utf8'))
const sections = subcourses.flatMap(subcourse => subcourse.sections.map(([file]) => join(process.argv[2], subcourse.folder, file)))
const lessonIds = new Set()
const referencedComments = new Set()
let nodeCount = 0

assert.deepEqual(course.subcourses.flatMap(subcourse => subcourse.chapterIds), course.chapters.map(chapter => chapter.id))
assert.equal(sections.length, course.chapters.length)

for (const [index, chapter] of course.chapters.entries())
{
    const records = splitRecords(cleanComments(readPgn(sections[index]).source))
    const primaryRecords = new Set()
    assert(chapter.lessons.length > 0)
    for (const lesson of chapter.lessons)
    {
        assert(!lessonIds.has(lesson.id))
        lessonIds.add(lesson.id)
        assert.equal(lesson.mainline.length, lesson.moveCount)
        assert(lesson.moveCount > 0)
        const visited = new Set()
        function validate(node, fen)
        {
            visited.add(node.id)
            for (const id of node.commentIds) {assert(course.comments[id]); referencedComments.add(id)}
            for (const next of node.next)
            {
                const child = lesson.nodes[next]
                const game = new Chess(fen)
                assert.equal(child.parentId, node.id)
                assert.equal(child.moveNumber, Number(game.fen().split(' ')[5]))
                const move = game.move(child.san)
                assert.equal(child.san, move.san)
                assert.equal(child.color, move.color === 'w' ? 'white' : 'black')
                validate(child, game.fen())
            }
        }
        validate(lesson.nodes[lesson.startNodeId], lesson.initialFen)
        assert.equal(visited.size, Object.keys(lesson.nodes).length)
        const game = new Chess(lesson.initialFen)
        for (const id of lesson.mainline) game.move(lesson.nodes[id].san)
        if (primaryRecords.has(lesson.sourceRecordIndex)) continue
        primaryRecords.add(lesson.sourceRecordIndex)
        const original = new Chess()
        original.loadPgn(records[lesson.sourceRecordIndex - 1].replace(/\{[^}]*\}/g, ' '))
        assert.deepEqual(lesson.mainline.map(id => lesson.nodes[id].san), original.history())
        assert.equal(game.fen(), original.fen())
        nodeCount += visited.size - 1
    }
}

for (const [id, comment] of Object.entries(course.comments)) assert(comment.text.trim() && !comment.text.includes('[%') && !comment.text.includes('�'), `Nieprawidłowy komentarz ${id}`)
assert.equal(referencedComments.size, Object.keys(course.comments).length)
assert.equal(course.stats.lessons, lessonIds.size)
assert.equal(course.stats.chapters, course.chapters.length)
console.log(JSON.stringify({chapters: course.chapters.length, lessons: lessonIds.size, comments: referencedComments.size, originalNodesVerified: nodeCount, result: 'OK'}))
