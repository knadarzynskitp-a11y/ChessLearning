import {readFileSync, writeFileSync, mkdirSync} from 'node:fs'
import {basename} from 'node:path'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'

const require = createRequire(new URL('../../frontend/package.json', import.meta.url))
const {Chess} = require('chess.js')
const folder = new URL('../data/courses/', import.meta.url)

export function markedText(source)
{
    const colors = {G: 'zielony', R: 'czerwony', B: 'niebieski', Y: 'żółty'}
    const result = []
    for (const match of source.matchAll(/\[%csl\s+([^\]]+)\]/g)) result.push(`Zaznaczone pola: ${match[1].split(',').map(item => `${item.slice(1)} (kolor ${colors[item[0]] ?? item[0]})`).join(', ')}.`)
    for (const match of source.matchAll(/\[%cal\s+([^\]]+)\]/g)) result.push(`Strzałki: ${match[1].split(',').map(item => `${item.slice(1,3)} → ${item.slice(3,5)} (kolor ${colors[item[0]] ?? item[0]})`).join(', ')}.`)
    return result.join('\n')
}

export function parseRecord(record, commentId, recordIndex)
{
    const headers = Object.fromEntries([...record.matchAll(/^\[(\w+)\s+"((?:\\.|[^"\\])*)"\]/gm)].map(match => [match[1], match[2].replace(/\\(["\\])/g, '$1')]))
    if (headers.Variant && headers.Variant !== 'Standard' && !(headers.Variant === 'From Position' && headers.FEN)) throw new Error(`Nieobsługiwany wariant: ${headers.Variant}`)
    const game = new Chess(headers.FEN)
    const initialFen = game.fen()
    const nodes = {n0000: {id: 'n0000', ply: 0, next: [], commentIds: []}}
    const positions = {n0000: initialFen}
    const results = {}
    const stack = []
    let current = 'n0000'
    let rav = 0
    const body = record.replace(/^\[[^\r\n]*\]\s*$/gm, '')
    const tokens = body.match(/\{[^}]*\}|;[^\r\n]*|\(|\)|\$\d+|[^\s(){};]+/g) ?? []
    for (let token of tokens)
    {
        if (token.startsWith(';')) continue
        if (token.startsWith('{')) {nodes[current].commentIds.push(commentId(token.slice(1,-1).trim())); continue}
        if (token === '(')
        {
            stack.push(current)
            current = nodes[current].parentId ?? 'n0000'
            game.load(positions[current])
            rav++
            continue
        }
        if (token === ')')
        {
            if (!stack.length) throw new Error(`Nadmiarowy nawias: zapis ${recordIndex}`)
            current = stack.pop()
            game.load(positions[current])
            continue
        }
        if (/^\$\d+$/.test(token)) {(nodes[current].nags ??= []).push(Number(token.slice(1))); continue}
        token = token.replace(/^\d+\.(?:\.\.)?/, '')
        if (!token || token === '...') continue
        if (['*','1-0','0-1','1/2-1/2'].includes(token)) {results[current] = token; continue}
        if (/^[!?]+$/.test(token)) {nodes[current].glyphs = token; continue}
        const glyphs = token.match(/[!?]+$/)?.[0]
        token = token.replace(/[!?]+$/, '').replace(/^0-0-0/, 'O-O-O').replace(/^0-0/, 'O-O')
        const moveNumber = Number(game.fen().split(' ')[5])
        let move
        try {move = game.move(token)}
        catch {throw new Error(`Nielegalny ruch ${token}; zapis ${recordIndex} (${headers.ChapterName ?? headers.Event}); FEN ${game.fen()}`)}
        const id = `n${String(Object.keys(nodes).length).padStart(4,'0')}`
        nodes[id] = {id, parentId: current, ply: nodes[current].ply + 1, moveNumber, color: move.color === 'w' ? 'white' : 'black', san: move.san, next: [], commentIds: [], ...(glyphs ? {glyphs} : {})}
        nodes[current].next.push(id)
        positions[id] = game.fen()
        current = id
    }
    if (stack.length) throw new Error(`Niedomknięty wariant: zapis ${recordIndex}`)
    return {headers, initialFen, nodes, rav, results}
}

export function importCourse(input, translationPath, outputName, id, trainingSide, allowUntranslated = false)
{
    const raw = readFileSync(input)
    const source = raw.toString('utf8').replace(/^\uFEFF/, '')
    const translation = JSON.parse(readFileSync(translationPath, 'utf8'))
    const texts = [...new Set([...source.matchAll(/\{([^}]*)\}/gs)].map(match => match[1].trim()))]
    const ids = new Map(texts.map((text, index) => [text, `c${String(index+1).padStart(4,'0')}`]))
    const comments = Object.fromEntries(texts.map(sourceText => {
        const key = ids.get(sourceText)
        const plain = sourceText.replace(/\[%[^\]]*\]/g, '').trim()
        if (plain && !translation.comments[key] && !allowUntranslated) throw new Error(`Brak tłumaczenia ${key}: ${plain}`)
        return [key, {text: [translation.comments[key] ?? plain, markedText(sourceText)].filter(Boolean).join('\n'), sourceText}]
    }))
    const records = source.split(/(?=^\[Event )/m).filter(record => record.trim()).map((record, index) => parseRecord(record, text => ids.get(text), index+1))
    const chapters = []
    let nextLesson = 0
    let excludedQuiz = 0
    let emptyHeaders = 0
    for (const [index, record] of records.entries())
    {
        const sourceTitle = record.headers.ChapterName ?? record.headers.Event ?? `Record ${index+1}`
        const title = translation.chapterTitles[sourceTitle] ?? sourceTitle
        const paths = []
        function visit(node, path)
        {
            if (!node.next.length) {paths.push(path); return}
            for (const child of node.next) visit(record.nodes[child], [...path, child])
        }
        visit(record.nodes.n0000, [])
        if (paths[0].length === 0 && !record.nodes.n0000.commentIds.some(key => comments[key].text)) {emptyHeaders++; continue}
        const lessons = []
        for (const path of paths)
        {
            const quizError = record.headers.ChapterMode === 'gamebook' && path.some(key => {
                const node = record.nodes[key]
                return node.color === trainingSide && record.nodes[node.parentId].next[0] !== key && (node.commentIds.some(comment => translation.quizFeedback?.includes(comment)) || node.nags?.some(nag => [2,4,6].includes(nag)))
            })
            if (quizError) {excludedQuiz++; continue}
            const first = lessons.length === 0
            const nodes = first ? record.nodes : Object.fromEntries(['n0000', ...path].map((key, position) => [key, {...record.nodes[key], next: position < path.length ? [path[position]] : []}]))
            const number = lessons.length+1
            lessons.push({id: `lesson-${String(++nextLesson).padStart(4,'0')}`, order: number, title: path.length === 0 ? title : number === 1 ? `${title} — linia główna` : `${title} — wariant ${number}`, sourceTitle, sourceRecordIndex: index+1, sourceHeaders: record.headers, trainingSide, initialFen: record.initialFen, startNodeId: 'n0000', result: record.results[path.at(-1) ?? 'n0000'] ?? (first ? record.headers.Result ?? '*' : '*'), moveCount: path.length, mainline: path, nodes})
        }
        chapters.push({id: `chapter-${String(chapters.length+1).padStart(2,'0')}`, order: chapters.length+1, title, sourceTitle, kind: /Introduction/.test(sourceTitle) ? 'introduction' : record.headers.White || /Games|Sample Game/.test(sourceTitle) ? 'modelGames' : 'theory', lessons})
    }
    const lessons = chapters.flatMap(chapter => chapter.lessons)
    const course = {schemaVersion: '1.0.0', id, title: translation.title, sourceTitle: records[0].headers.StudyName, language: 'pl', sourceLanguage: 'en', trainingSide, notation: 'SAN', source: {fileName: basename(input), format: 'PGN', sha256: createHash('sha256').update(raw).digest('hex')}, translation: {status: 'complete', textFields: ['title','chapters[].title','chapters[].lessons[].title','comments.*.text'], sourcePreserved: true}, stats: {chapters: chapters.length, lessons: lessons.length, moveOccurrences: lessons.reduce((count, lesson) => count + lesson.moveCount, 0), commentOccurrences: lessons.reduce((count, lesson) => count + ['n0000', ...lesson.mainline].reduce((sum, node) => sum + lesson.nodes[node].commentIds.length, 0), 0), uniqueComments: texts.length, translatedComments: texts.length, explicitPgnRavBranches: records.reduce((count, record) => count + record.rav, 0)}, chapters, comments}
    mkdirSync(folder, {recursive: true})
    if (!allowUntranslated) writeFileSync(new URL(outputName, folder), JSON.stringify(course, null, 2)+'\n')
    console.log(JSON.stringify({id, ...course.stats, sourceRecords: records.length, sourceMoves: records.reduce((count, record) => count+Object.keys(record.nodes).length-1, 0), excludedQuiz, emptyHeaders, chapters: chapters.map(chapter => ({title: chapter.title, lessons: chapter.lessons.length}))}))
    return course
}

if (process.argv[1].endsWith('importPgnCourses.mjs') && process.argv[2])
{
    const configs = [
        ['sicilian-najdorf-repertoire','najdorf','najdorf.pl.json','black'],
        ['english-opening','english','partia-angielska.pl.json','white']
    ]
    for (const [index, [id, key, output, side]] of configs.entries()) importCourse(process.argv[index+2], new URL(`../data/course-translations/${key}.pl.json`, import.meta.url), output, id, side, process.argv.includes('--inspect'))
}
