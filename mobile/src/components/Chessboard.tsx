import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import type { Square } from 'chess.js'
import { Animated, Image, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native'
import type { Appearance } from '../types'
import { boardPoint, boardSquare } from './boardTouch'
import type { BoardTouch } from './boardTouch'

const pieces = {
    neo: {
        wp: require('../../assets/pieces/neo/wp.png'),
        wn: require('../../assets/pieces/neo/wn.png'),
        wb: require('../../assets/pieces/neo/wb.png'),
        wr: require('../../assets/pieces/neo/wr.png'),
        wq: require('../../assets/pieces/neo/wq.png'),
        wk: require('../../assets/pieces/neo/wk.png'),
        bp: require('../../assets/pieces/neo/bp.png'),
        bn: require('../../assets/pieces/neo/bn.png'),
        bb: require('../../assets/pieces/neo/bb.png'),
        br: require('../../assets/pieces/neo/br.png'),
        bq: require('../../assets/pieces/neo/bq.png'),
        bk: require('../../assets/pieces/neo/bk.png')
    },
    alpha: {
        wp: require('../../assets/pieces/alpha/wp.png'),
        wn: require('../../assets/pieces/alpha/wn.png'),
        wb: require('../../assets/pieces/alpha/wb.png'),
        wr: require('../../assets/pieces/alpha/wr.png'),
        wq: require('../../assets/pieces/alpha/wq.png'),
        wk: require('../../assets/pieces/alpha/wk.png'),
        bp: require('../../assets/pieces/alpha/bp.png'),
        bn: require('../../assets/pieces/alpha/bn.png'),
        bb: require('../../assets/pieces/alpha/bb.png'),
        br: require('../../assets/pieces/alpha/br.png'),
        bq: require('../../assets/pieces/alpha/bq.png'),
        bk: require('../../assets/pieces/alpha/bk.png')
    },
    wood: {
        wp: require('../../assets/pieces/wood/wp.png'),
        wn: require('../../assets/pieces/wood/wn.png'),
        wb: require('../../assets/pieces/wood/wb.png'),
        wr: require('../../assets/pieces/wood/wr.png'),
        wq: require('../../assets/pieces/wood/wq.png'),
        wk: require('../../assets/pieces/wood/wk.png'),
        bp: require('../../assets/pieces/wood/bp.png'),
        bn: require('../../assets/pieces/wood/bn.png'),
        bb: require('../../assets/pieces/wood/bb.png'),
        br: require('../../assets/pieces/wood/br.png'),
        bq: require('../../assets/pieces/wood/bq.png'),
        bk: require('../../assets/pieces/wood/bk.png')
    }
}

export const boards = {
    slate: {light: "#c5cbd3", dark: "#677387"},
    blue: {light: "#d4e0ec", dark: "#6b8eb2"},
    wood: {light: "#e6cfaa", dark: "#a37c55"},
    forest: {light: "#dee5cc", dark: "#6f8a65"}
}

export default function Chessboard({fen, appearance, lastMove, hintMove, onMove}: {fen: string, appearance: Appearance, lastMove?: {from: string, to: string}, hintMove?: {from: string, to: string}, onMove?: (from: string, to: string) => void})
{
    const [selected, setSelected] = useState<string | null>(null)
    const [drag, setDrag] = useState<{fen: string, from: string, piece: keyof typeof pieces.neo} | null>(null)
    const [size, setSize] = useState(0)
    const boardSize = useRef(0)
    const gesture = useRef<{fen: string, from: Square, piece: keyof typeof pieces.neo | null, moved: boolean, start: BoardTouch, size: number} | null>(null)
    const dragPosition = useRef(new Animated.ValueXY()).current
    const game = useMemo(() => new Chess(fen), [fen])
    useEffect(() => {setSelected(null); setDrag(null); gesture.current = null}, [fen, appearance.flipped])
    const files = appearance.flipped ? "hgfedcba" : "abcdefgh"
    const ranks = appearance.flipped ? "12345678" : "87654321"
    const names: Record<string, string> = {p: "pionek", n: "skoczek", b: "goniec", r: "wieża", q: "hetman", k: "król"}

    function choose(square: string)
    {
        if (!onMove) return
        if (selected === square) {setSelected(null); return}
        const piece = game.get(square as Square)
        if (piece?.color === game.turn()) {setSelected(square); return}
        if (selected && game.moves({square: selected as Square, verbose: true}).some(move => move.to === square))
        {
            onMove(selected, square)
            setSelected(null)
        }
    }

    const live = useRef({game, onMove, appearance, choose})
    live.current = {game, onMove, appearance, choose}

    function squareAt(x: number, y: number)
    {
        return boardSquare(x, y, boardSize.current, live.current.appearance.flipped) as Square | null
    }

    const responder = useMemo(() => PanResponder.create({
        onStartShouldSetPanResponder: event => Boolean(live.current.onMove && event.nativeEvent.touches.length === 1),
        onStartShouldSetPanResponderCapture: event => Boolean(live.current.onMove && event.nativeEvent.touches.length === 1),
        onPanResponderGrant: event => {
            const {locationX, locationY, pageX, pageY} = event.nativeEvent
            const from = squareAt(locationX, locationY)
            if (!from) return
            const piece = live.current.game.get(from)
            const movable = piece?.color === live.current.game.turn()
            const key = piece && movable ? `${piece.color}${piece.type}` as keyof typeof pieces.neo : null
            gesture.current = {fen: live.current.game.fen(), from, piece: key, moved: false, start: {locationX, locationY, pageX, pageY}, size: boardSize.current}
            if (key)
            {
                dragPosition.setValue({x: locationX - boardSize.current / 16, y: locationY - boardSize.current / 16})
                setDrag({fen: live.current.game.fen(), from, piece: key})
            }
        },
        onPanResponderMove: (event, state) => {
            const current = gesture.current
            if (!current) return
            if (state.numberActiveTouches !== 1 || current.fen !== live.current.game.fen() || current.size !== boardSize.current) {gesture.current = null; setDrag(null); return}
            if (Math.hypot(state.dx, state.dy) > 6) current.moved = true
            if (current.piece)
            {
                const point = boardPoint(current.start, event.nativeEvent)
                dragPosition.setValue({x: point.x - current.size / 16, y: point.y - current.size / 16})
            }
        },
        onPanResponderRelease: (event, state) => {
            const current = gesture.current
            gesture.current = null
            setDrag(null)
            if (!current || current.fen !== live.current.game.fen() || current.size !== boardSize.current || !live.current.onMove) return
            const point = boardPoint(current.start, event.nativeEvent)
            const to = squareAt(point.x, point.y)
            if (!to) return
            if (current.moved || Math.hypot(state.dx, state.dy) > 6)
            {
                if (current.piece && current.from !== to) live.current.onMove(current.from, to)
                setSelected(null)
            }
            else live.current.choose(current.from)
        },
        onPanResponderTerminationRequest: () => false,
        onPanResponderTerminate: () => {gesture.current = null; setDrag(null)}
    }), [])

    return <View style={styles.board} accessibilityLabel="Szachownica" onLayout={event => {
        setSize(event.nativeEvent.layout.width)
        boardSize.current = event.nativeEvent.layout.width
    }}>
        {[...ranks].map((rank, row) => <View style={styles.row} key={rank}>{[...files].map((file, column) => {
            const square = file + rank
            const piece = game.get(square as Square)
            const dark = (file.charCodeAt(0) + Number(rank)) % 2 === 0
            const marked = appearance.highlight && (lastMove?.from === square || lastMove?.to === square)
            const hint = hintMove?.from === square || hintMove?.to === square
            const source = piece ? pieces[appearance.pieces][`${piece.color}${piece.type}` as keyof typeof pieces.neo] : undefined
            return <Pressable key={square} accessibilityRole="button" accessibilityState={{selected: selected === square, disabled: !onMove}} accessibilityLabel={`${square}${piece ? `, ${piece.color === "w" ? "białe" : "czarne"}: ${names[piece.type]}` : ", puste"}${hint ? ", podpowiedź" : ""}`} disabled={!onMove} onPress={() => choose(square)} style={[styles.square, {backgroundColor: dark ? boards[appearance.board].dark : boards[appearance.board].light}]}>
                {marked && <View pointerEvents="none" style={styles.lastMove} />}
                {source && <Image source={source} style={[styles.piece, drag?.fen === fen && drag.from === square && styles.hiddenPiece]} />}
                {(selected === square || hint) && <View pointerEvents="none" style={[styles.outline, hint && styles.hint]} />}
                {appearance.coordinates && column === 0 && <Text style={[styles.rank, {color: dark ? "#e5e9ef" : "#374151"}]}>{rank}</Text>}
                {appearance.coordinates && row === 7 && <Text style={[styles.file, {color: dark ? "#e5e9ef" : "#374151"}]}>{file}</Text>}
            </Pressable>
        })}</View>)}
        {onMove && <View collapsable={false} accessible={false} importantForAccessibility="no" style={styles.touchSurface} {...responder.panHandlers} />}
        {drag?.fen === fen && <Animated.View pointerEvents="none" style={[styles.draggedPiece, {width: size / 8, height: size / 8, transform: dragPosition.getTranslateTransform()}]}><Image source={pieces[appearance.pieces][drag.piece]} style={styles.piece} /></Animated.View>}
    </View>
}

const styles = StyleSheet.create({
    board: {width: "100%", aspectRatio: 1, overflow: "hidden", borderRadius: 4},
    row: {flex: 1, flexDirection: "row"},
    square: {flex: 1, aspectRatio: 1, justifyContent: "center", alignItems: "center"},
    piece: {width: "100%", height: "100%", resizeMode: "contain"},
    hiddenPiece: {opacity: 0},
    touchSurface: {position: "absolute", top: 0, bottom: 0, left: 0, right: 0, zIndex: 4},
    draggedPiece: {position: "absolute", top: 0, left: 0, zIndex: 5},
    lastMove: {position: "absolute", top: 0, bottom: 0, left: 0, right: 0, backgroundColor: "#3d82ee55"},
    outline: {position: "absolute", top: 0, bottom: 0, left: 0, right: 0, borderWidth: 3, borderColor: "#a5c1f7"},
    hint: {borderColor: "#f0c675"},
    rank: {position: "absolute", top: 2, left: 3, fontSize: 9, fontWeight: "600"},
    file: {position: "absolute", bottom: 1, right: 3, fontSize: 9, fontWeight: "600"}
})
