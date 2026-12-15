import type { Appearance } from '../types'

export default function Piece({piece, style = "neo"}: {piece: string, style?: Appearance["pieces"]})
{
    const color = piece === piece.toUpperCase() ? "w" : "b"
    return <img className={`chess-piece piece-${style}`} src={`/pieces/${style}/${color}${piece.toLowerCase()}.png`} alt="" aria-hidden="true" draggable={false} width={150} height={150} />
}
