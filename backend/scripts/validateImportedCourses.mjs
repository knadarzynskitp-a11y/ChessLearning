import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'

const require = createRequire(new URL('../../frontend/package.json', import.meta.url))
const {Chess} = require('chess.js')
const files = ['najdorf.pl.json', 'partia-angielska.pl.json']
for (const [fileIndex, file] of files.entries())
{
    const course = JSON.parse(readFileSync(new URL(`../data/courses/${file}`, import.meta.url), 'utf8'))
    const raw = readFileSync(process.argv[fileIndex+2])
    const source = raw.toString('utf8').replace(/^\uFEFF/, '')
    const records = source.split(/(?=^\[Event )/m).filter(record => record.trim())
    const originalComments = new Set([...source.matchAll(/\{([^}]*)\}/gs)].map(match => match[1].trim()))
    assert.equal(course.source.sha256, createHash('sha256').update(raw).digest('hex'))
    assert.deepEqual(new Set(Object.values(course.comments).map(comment => comment.sourceText)), originalComments)
    assert.equal(course.language, 'pl')
    assert.equal(course.translation.status, 'complete')
    const lessonIds = new Set()
    const primaryRecords = new Set()
    const referencedComments = new Set()
    let nodeCount = 0
    let branches = 0
    let primaryMoves = 0
    for (const chapter of course.chapters)
    {
        assert(chapter.lessons.length > 0)
        for (const lesson of chapter.lessons)
        {
            assert(!lessonIds.has(lesson.id))
            lessonIds.add(lesson.id)
            assert.equal(lesson.trainingSide, course.trainingSide)
            assert.equal(lesson.mainline.length, lesson.moveCount)
            const root = lesson.nodes[lesson.startNodeId]
            assert(root && root.ply === 0)
            const visited = new Set()
            function validate(node, fen)
            {
                assert(!visited.has(node.id))
                visited.add(node.id)
                for (const key of node.commentIds) {assert(course.comments[key], `Brak komentarza ${key}`); referencedComments.add(key)}
                for (const next of node.next)
                {
                    const child = lesson.nodes[next]
                    assert.equal(child.parentId, node.id)
                    assert.equal(child.ply, node.ply+1)
                    const game = new Chess(fen)
                    assert.equal(child.moveNumber, Number(game.fen().split(' ')[5]))
                    const move = game.move(child.san)
                    assert.equal(child.color, move.color === 'w' ? 'white' : 'black')
                    assert.equal(child.san, move.san)
                    validate(child, game.fen())
                }
            }
            validate(root, lesson.initialFen)
            assert.equal(visited.size, Object.keys(lesson.nodes).length)
            const game = new Chess(lesson.initialFen)
            let current = root
            for (const id of lesson.mainline)
            {
                assert(current.next.includes(id))
                current = lesson.nodes[id]
                game.move(current.san)
            }
            assert.equal(current.next.length, 0)
            if (!primaryRecords.has(lesson.sourceRecordIndex))
            {
                primaryRecords.add(lesson.sourceRecordIndex)
                const original = new Chess()
                original.loadPgn(records[lesson.sourceRecordIndex-1].replace(/\{[^}]*\}/gs, ' '))
                assert.deepEqual(lesson.mainline.map(id => lesson.nodes[id].san), original.history())
                assert.equal(game.fen(), original.fen())
                nodeCount += Object.keys(lesson.nodes).length-1
                branches += Object.values(lesson.nodes).reduce((count, node) => count + Math.max(0, node.next.length-1), 0)
                primaryMoves += lesson.moveCount
            }
        }
    }
    for (const [id, comment] of Object.entries(course.comments))
    {
        assert(comment.text.trim(), `Pusty komentarz ${id}`)
        assert(!comment.text.includes('[%'), `Nieprzetworzony znacznik ${id}`)
        const plain = comment.sourceText.replace(/\[%[^\]]*\]/g, '').trim()
        if (/[A-Za-z]{4}/.test(plain)) assert.notEqual(comment.text, plain, `Brak tłumaczenia ${id}`)
    }
    assert.equal(course.stats.lessons, lessonIds.size)
    assert.equal(course.stats.chapters, course.chapters.length)
    assert.equal(course.stats.uniqueComments, originalComments.size)
    assert.equal(referencedComments.size, originalComments.size)
    const sourceBranches = (source.replace(/^\[[^\r\n]*\]\s*$/gm, '').replace(/\{[^}]*\}/gs, '').match(/\(/g) ?? []).length
    assert.equal(branches, sourceBranches)
    assert.equal(course.stats.explicitPgnRavBranches, sourceBranches)
    console.log(JSON.stringify({file, chapters: course.chapters.length, lessons: lessonIds.size, comments: originalComments.size, originalNodesVerified: nodeCount, mainlineMovesComparedWithPgn: primaryMoves, result: 'OK'}))
}
