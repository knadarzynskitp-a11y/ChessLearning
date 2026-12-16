import {readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {parseRecord, markedText} from './importPgnCourses.mjs'

export const subcourses = [
    {id: 'przyspieszony-smok-nowy', title: 'Przyspieszony smok — nowy kurs', folder: 'nowy kurs', sections: [
        ['Wariant-Glowny.pgn', 'Wariant główny'],
        ['Dewiacje-Wariantu-Glownego.pgn', 'Dewiacje wariantu głównego'],
        ['Wariant-4.Hxd4-nowy.pgn', 'Wariant 4.Hxd4'],
        ['Wariant_Maroczego-6.pgn', 'Wariant Maroczego'],
        ['Warianty-rzadko-spotykane.pgn', 'Warianty rzadko spotykane', {2: 'Teoria wariantu ze Sb3', 4: 'Teoria wariantu 3.c3'}]
    ]},
    {id: 'przyspieszony-smok-stary', title: 'Przyspieszony smok — stary kurs', folder: 'stary kurs', sections: [
        ['Wariant_glowny-1-1.pgn', 'Wariant główny'],
        ['Dewiacje_wariantu_glownego-.pgn', 'Dewiacje wariantu głównego'],
        ['Wariant_Sb3-1-1.pgn', 'Warianty ze Sb3'],
        ['Wariant_Maroczego-1-1.pgn', 'Wariant Maroczego'],
        ['Wariant_4.Hxd4-1-1 (2).pgn', 'Wariant 4.Hxd4'],
        ['Wariant_3.c3- (2).pgn', 'Wariant 3.c3']
    ]},
    {id: 'slowianska-skrocona', title: 'Obrona słowiańska — kurs skrócony', folder: 'słowianska skrocona', sections: [
        ['Wariant-5.a4- (1).pgn', 'Wariant 5.a4'],
        ['Wariant-5.c5-1-1 (1).pgn', 'Wariant 5.c5'],
        ['Wariant-5.e3-1-1 (1).pgn', 'Wariant 5.e3'],
        ['Wariant-5.g3-1-1 (1).pgn', 'Wariant 5.g3'],
        ['Wariant-5.Se5-1-1 (1).pgn', 'Wariant 5.Se5'],
        ['Boczne-1-1 (1).pgn', 'Warianty boczne']
    ]},
    {id: 'slowianska-wiekszy', title: 'Obrona słowiańska — większy kurs', folder: 'wiekszy kurs', sections: [
        ['3-cxd5-wymienny-teoria.pgn', 'Wariant wymienny 3.cxd5 — teoria'],
        ['Sc3-bez-Sf3.pgn', '3.Sc3 bez Sf3 — teoria'],
        ['Sf3-i-e3-bez-Sc3.pgn', '4.e3 bez Sc3 — teoria'],
        ['Hb3-i-Hc2-cala-teoria.pgn', 'Hb3 i Hc2 — cała teoria'],
        ['4g3-i-5g3.pgn', '4.g3 i 5.g3 — teoria'],
        ['5-a4-cala-teoria.pgn', '5.a4 — cała teoria'],
        ['5-c5-cala-teoria-b6.pgn', '5.c5 — cała teoria'],
        ['5-cxd5-cala-teoria.pgn', '5.cxd5 — cała teoria'],
        ['5-e3-cala-teoria.pgn', '5.e3 — cała teoria'],
        ['5-Gf4-i-Gg5 (3).pgn', '5.Gf4 i 5.Gg5 — teoria'],
        ['5-Se5.pgn', '5.Se5 — teoria'],
        ['Wariant-5.a4- (2).pgn', 'Wariant 5.a4'],
        ['Wariant-5.c5-1-1 (2).pgn', 'Wariant 5.c5'],
        ['Wariant-5.e3-1-1 (2).pgn', 'Wariant 5.e3'],
        ['Wariant-5.g3-1-1 (2).pgn', 'Wariant 5.g3'],
        ['Wariant-5.Se5-1-1 (2).pgn', 'Wariant 5.Se5'],
        ['Boczne-1-1 (2).pgn', 'Warianty boczne']
    ]}
]

const titles = {
    'Wariant Glowny': 'Wariant główny',
    'Dewiacje wariantu glownego': 'Dewiacje wariantu głównego',
    'Teoria Glowny': 'Teoria wariantu głównego',
    'Teoria anty-Jugoslowianski': 'Teoria wariantu antyjugosłowiańskiego',
    'Teoria wariant 7.f3 i 8.Gc4': 'Teoria wariantu 7.f3 i 8.Gc4',
    'Pulapka 7...Ha5 8.f3?/Hd2?': 'Pułapka 7...Ha5 8.f3?/Hd2?',
    '5.Ne5': '5.Se5',
    '3.Nc3 5.Qc2': '3.Sc3 i 5.Hc2',
    'Hb3/Hc2': 'Hb3 i Hc2',
    '5.Gg5/Gf4': '5.Gf4 i 5.Gg5'
}

export function readPgn(path)
{
    const raw = readFileSync(path)
    const bytes = raw.subarray(0, 3).toString('hex') === 'efbbbf' ? raw.subarray(3) : raw
    let source
    try {source = new TextDecoder('utf-8', {fatal: true}).decode(bytes)}
    catch {source = new TextDecoder('windows-1250').decode(bytes)}
    return {raw, source: source.replace(/^(.{78}\p{Ll})\r?\n(?=\p{Ll})/gmu, '$1')}
}

export function splitRecords(source)
{
    return source.split(/(?=^\[Event )/m).filter(record => record.trim())
}

function plainText(comment)
{
    return comment.replace(/\[%[^\]]*\]/g, '').replace(/\s+/g, ' ').trim()
}

export function cleanComments(source)
{
    return source.replace(/\{([^}]*)\}/g, (comment, text) => plainText(text) || markedText(text) ? `{${text.replace(/\s+/g, ' ').trim()}}` : ' ')
}

function repairLetters(text)
{
    return text.replace(/(?<=\p{L})>=/gu, 'ą').replace(/\bju\?(?= )/g, 'już').replace(/\bDu\?y\b/g, 'Duży').replace('wie?y', 'wieży').replace('skutecznooć', 'skuteczność')
}

function polishMove(node)
{
    const pieces = {N: 'S', B: 'G', R: 'W', Q: 'H'}
    return `${node.moveNumber}${node.color === 'white' ? '.' : '...'}${node.san.replace(/[NBRQ]/g, piece => pieces[piece])}`
}

function findPaths(nodes)
{
    const paths = []
    function visit(node, path)
    {
        if (!node.next.length) {paths.push(path); return}
        for (const child of node.next) visit(nodes[child], [...path, child])
    }
    visit(nodes.n0000, [])
    return paths
}

function isBadLine(record, path)
{
    return path.some(id => record.nodes[id].color === 'black' && record.nodes[id].nags?.some(nag => nag === 2 || nag === 4)) || record.nodes[path.at(-1)].nags?.some(nag => nag === 16 || nag === 18)
}

function isGame(headers)
{
    return headers.White !== '?' && headers.Black !== '?'
}

function lessonTitle(headers)
{
    if (!isGame(headers)) return titles[headers.White] ?? headers.White
    const year = headers.Date?.slice(0, 4)
    return `${headers.White} – ${headers.Black}${/^\d{4}$/.test(year) ? ` (${year})` : ''}`
}

export function importCzerwCourse(root)
{
    const comments = {}
    const commentIds = new Map()
    const chapters = []
    const groups = []
    const hash = createHash('sha256')
    const skipped = {emptyRecords: 0, mergedQuestions: 0, badLines: 0}
    let nextLesson = 0
    let branches = 0

    function commentId(sourceText)
    {
        if (!commentIds.has(sourceText))
        {
            const id = `c${String(commentIds.size + 1).padStart(4, '0')}`
            commentIds.set(sourceText, id)
            comments[id] = {text: [repairLetters(plainText(sourceText)), markedText(sourceText)].filter(Boolean).join('\n'), sourceText}
        }
        return commentIds.get(sourceText)
    }

    for (const subcourse of subcourses)
    {
        const chapterIds = []
        for (const [file, title, customTitles = {}] of subcourse.sections)
        {
            const {raw, source} = readPgn(join(root, subcourse.folder, file))
            hash.update(raw)
            const records = splitRecords(cleanComments(source)).map((record, index) => parseRecord(record, commentId, index + 1))
            const lessons = []
            let question = null
            for (const [index, record] of records.entries())
            {
                const paths = findPaths(record.nodes)
                branches += record.rav
                if (!paths[0].length && !record.nodes.n0000.commentIds.length) {skipped.emptyRecords++; continue}
                const task = record.headers.FEN && record.headers.White.match(/^\d+/)?.[0]
                if (task && !question) {question = record; skipped.mergedQuestions++; continue}
                if (question)
                {
                    for (const [id, node] of Object.entries(question.nodes))
                    {
                        if (question.headers.White.trim() !== task || record.nodes[id]?.san !== node.san) throw new Error(`Zadanie nie pasuje do rozwiązania: ${file}, zapis ${index + 1}`)
                        record.nodes[id].commentIds.unshift(...node.commentIds)
                    }
                    question = null
                }
                const name = task ? `Zadanie ${task}` : customTitles[index + 1] ?? lessonTitle(record.headers)
                const single = Boolean(task) || isGame(record.headers)
                for (const [pathIndex, path] of (single ? paths.slice(0, 1) : paths).entries())
                {
                    if (pathIndex && isBadLine(record, path)) {skipped.badLines++; continue}
                    const nodes = pathIndex === 0 ? record.nodes : Object.fromEntries(['n0000', ...path].map((id, position) => [id, {...record.nodes[id], next: path.slice(position, position + 1)}]))
                    const changes = path.map(id => record.nodes[id]).filter(node => record.nodes[node.parentId].next[0] !== node.id)
                    const suffix = single || paths.length === 1 ? '' : pathIndex === 0 ? ' — linia główna' : ` — ${changes.map(polishMove).join(', ')}`
                    lessons.push({id: `lesson-${String(++nextLesson).padStart(4, '0')}`, order: lessons.length + 1, title: name + suffix, sourceTitle: record.headers.White, sourceRecordIndex: index + 1, sourceHeaders: record.headers, trainingSide: 'black', initialFen: record.initialFen, startNodeId: 'n0000', result: record.results[path.at(-1)] ?? (pathIndex === 0 ? record.headers.Result : '*'), moveCount: path.length, mainline: path, nodes})
                }
            }
            if (question) throw new Error(`Brak rozwiązania zadania: ${file}`)
            const id = `chapter-${String(chapters.length + 1).padStart(2, '0')}`
            chapterIds.push(id)
            chapters.push({id, order: chapters.length + 1, title, sourceTitle: file, kind: 'theory', lessons})
        }
        groups.push({id: subcourse.id, title: subcourse.title, chapterIds})
    }

    const lessons = chapters.flatMap(chapter => chapter.lessons)
    const course = {
        schemaVersion: '1.0.0',
        id: 'kursy-czerwa',
        title: 'Kursy Dawida Czerwa',
        sourceTitle: 'Kursy Czerw',
        language: 'pl',
        sourceLanguage: 'pl',
        trainingSide: 'black',
        notation: 'SAN',
        source: {fileName: 'Kursy Czerw.zip', format: 'PGN', sha256: hash.digest('hex')},
        translation: {status: 'complete', textFields: [], sourcePreserved: true},
        stats: {
            chapters: chapters.length,
            lessons: lessons.length,
            moveOccurrences: lessons.reduce((count, lesson) => count + lesson.moveCount, 0),
            commentOccurrences: lessons.reduce((count, lesson) => count + ['n0000', ...lesson.mainline].reduce((sum, id) => sum + lesson.nodes[id].commentIds.length, 0), 0),
            uniqueComments: commentIds.size,
            translatedComments: 0,
            explicitPgnRavBranches: branches
        },
        subcourses: groups,
        chapters,
        comments
    }
    return {course, skipped}
}

if (process.argv[1].endsWith('importCzerwCourse.mjs'))
{
    const {course, skipped} = importCzerwCourse(process.argv[2])
    writeFileSync(new URL('../data/courses/czerw.pl.json', import.meta.url), JSON.stringify(course, null, 2) + '\n')
    console.log(JSON.stringify({...course.stats, ...skipped}))
    for (const subcourse of course.subcourses)
    {
        const sections = course.chapters.filter(chapter => subcourse.chapterIds.includes(chapter.id))
        console.log(`${subcourse.title}: sekcje ${sections.length}, lekcje ${sections.reduce((count, chapter) => count + chapter.lessons.length, 0)}`)
        for (const chapter of sections) console.log(`  ${chapter.title}: ${chapter.lessons.length}`)
    }
}
