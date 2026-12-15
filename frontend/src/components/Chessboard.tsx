import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent } from 'react'
import type { Appearance } from '../types'
import Piece from './Piece'

export const boardThemes = {
    slate: {name: "Grafit", light: "#b3b7bd", dark: "#737b87"},
    blue: {name: "Niebieski", light: "#b7c9dc", dark: "#6581a6"},
    wood: {name: "Drewno", light: "#ddcfb3", dark: "#a18465"},
    forest: {name: "Oliwkowy", light: "#dedfce", dark: "#809375"}
}

const pieceNames: Record<string, string> = {p: "pionek", r: "wieża", n: "skoczek", b: "goniec", q: "hetman", k: "król"}

export default function Chessboard({fen, appearance, lastMove, hintMove, onMove, compact = false}: {fen: string, appearance: Appearance, lastMove?: {from: string, to: string}, hintMove?: {from: string, to: string}, onMove?: (from: string, to: string) => void, compact?: boolean})
{
    const [selection, setSelection] = useState<{fen: string, square: string} | null>(null)
    const [drag, setDrag] = useState<{fen: string, square: string, piece: string, x: number, y: number} | null>(null)
    const board = useRef<HTMLDivElement>(null)
    const gesture = useRef<{id: number, fen: string, square: string, piece: string, x: number, y: number, moved: boolean} | null>(null)
    useEffect(() => {gesture.current = null; setDrag(null); setSelection(null)}, [fen, appearance.flipped])
    const selected = selection?.fen === fen ? selection.square : null
    const rows = fen.split(" ")[0].split("/").map(row => [...row].flatMap(piece => /[1-8]/.test(piece) ? Array<string>(Number(piece)).fill("") : [piece]))
    const ranks = appearance.flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7]
    const files = appearance.flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7]
    const theme = boardThemes[appearance.board]

    function squareAt(x: number, y: number)
    {
        const bounds = board.current!.getBoundingClientRect()
        const column = Math.floor((x - bounds.left) * 8 / bounds.width)
        const row = Math.floor((y - bounds.top) * 8 / bounds.height)
        if (column < 0 || column > 7 || row < 0 || row > 7) return null
        return {square: `${String.fromCharCode(97 + files[column])}${8 - ranks[row]}`, piece: rows[ranks[row]][files[column]], x: x - bounds.left, y: y - bounds.top}
    }

    function startDrag(event: PointerEvent<HTMLDivElement>)
    {
        if (!onMove || !event.isPrimary || event.button !== 0 || gesture.current) return
        const target = squareAt(event.clientX, event.clientY)
        if (!target) return
        const ownPiece = target.piece && (fen.split(" ")[1] === "w" ? target.piece === target.piece.toUpperCase() : target.piece === target.piece.toLowerCase())
        gesture.current = {id: event.pointerId, fen, square: target.square, piece: ownPiece ? target.piece : "", x: event.clientX, y: event.clientY, moved: false}
        event.currentTarget.setPointerCapture(event.pointerId)
    }

    function moveDrag(event: PointerEvent<HTMLDivElement>)
    {
        const current = gesture.current
        if (!current || current.id !== event.pointerId) return
        if (current.fen !== fen) {gesture.current = null; setDrag(null); return}
        if (Math.hypot(event.clientX - current.x, event.clientY - current.y) > 6) current.moved = true
        if (current.moved && current.piece)
        {
            const bounds = event.currentTarget.getBoundingClientRect()
            setDrag({fen, square: current.square, piece: current.piece, x: event.clientX - bounds.left, y: event.clientY - bounds.top})
        }
    }

    function finishDrag(event: PointerEvent<HTMLDivElement>)
    {
        const current = gesture.current
        if (!current || current.id !== event.pointerId) return
        gesture.current = null
        setDrag(null)
        const target = squareAt(event.clientX, event.clientY)
        if (current.fen !== fen || !target || !onMove) return
        if (current.moved)
        {
            if (current.piece && current.square !== target.square) onMove(current.square, target.square)
            setSelection(null)
        }
        else choose(current.square, rows[8 - Number(current.square[1])][current.square.charCodeAt(0) - 97])
    }

    function choose(square: string, piece: string)
    {
        if (!onMove) return
        if (selected === square) return setSelection(null)

        if (selected)
        {
            const ownPiece = piece && (fen.split(" ")[1] === "w" ? piece === piece.toUpperCase() : piece === piece.toLowerCase())
            if (ownPiece) return setSelection({fen, square})
            onMove(selected, square)
            setSelection(null)
        }
        else if (piece)
        {
            setSelection({fen, square})
        }
    }

    if (rows.length !== 8 || rows.some(row => row.length !== 8)) return <div role="alert">Nieprawidłowa pozycja.</div>

    return <div ref={board} className={`chessboard ${compact ? "compact-board" : ""} ${onMove ? "interactive-board" : ""}`} style={{"--light-square": theme.light, "--dark-square": theme.dark} as CSSProperties} role="group" aria-label="Szachownica" onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={finishDrag} onPointerCancel={() => {gesture.current = null; setDrag(null)}} onLostPointerCapture={() => {gesture.current = null; setDrag(null)}}>{ranks.flatMap((rank, rowIndex) => files.map((file, columnIndex) => {
        const square = `${String.fromCharCode(97 + file)}${8 - rank}`
        const piece = rows[rank][file]
        const isLast = appearance.highlight && (lastMove?.from === square || lastMove?.to === square)
        const label = `${square}${piece ? `, ${piece === piece.toUpperCase() ? "białe" : "czarne"}: ${pieceNames[piece.toLowerCase()]}` : ", puste pole"}`

        const isHintSource = hintMove?.from === square
        const isHintTarget = hintMove?.to === square

        return <button type="button" className={`board-square ${(rank + file) % 2 ? "dark-square" : "light-square"} ${isLast ? "last-move" : ""} ${selected === square ? "selected-square" : ""} ${isHintSource ? "hint-source" : ""} ${isHintTarget ? "hint-target" : ""} ${drag?.fen === fen && drag.square === square ? "drag-origin" : ""}`} key={square} aria-label={label} aria-description={isHintSource ? "Podpowiedź: rusz tę figurę" : isHintTarget ? "Podpowiedź: pole docelowe" : undefined} aria-pressed={selected === square} onClick={event => {if (event.detail === 0) choose(square, piece)}} onContextMenu={event => {if (onMove) event.preventDefault()}}>
            {appearance.coordinates && columnIndex === 0 && <span className="rank-label">{8 - rank}</span>}
            {piece && <Piece piece={piece} style={appearance.pieces} />}
            {appearance.coordinates && rowIndex === 7 && <span className="file-label">{String.fromCharCode(97 + file)}</span>}
        </button>
    }))}{drag?.fen === fen && <span className="dragged-piece" style={{left: drag.x, top: drag.y}} aria-hidden="true"><Piece piece={drag.piece} style={appearance.pieces} /></span>}</div>
}
