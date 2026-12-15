export interface BoardTouch {
    locationX: number;
    locationY: number;
    pageX: number;
    pageY: number;
}

export function boardPoint(start: BoardTouch, point: {pageX: number, pageY: number})
{
    return {x: start.locationX + point.pageX - start.pageX, y: start.locationY + point.pageY - start.pageY}
}

export function boardSquare(x: number, y: number, size: number, flipped: boolean)
{
    if (size <= 0 || !Number.isFinite(x) || !Number.isFinite(y)) return null
    const column = Math.floor(x * 8 / size)
    const row = Math.floor(y * 8 / size)
    if (column < 0 || column > 7 || row < 0 || row > 7) return null
    return `${String.fromCharCode(97 + (flipped ? 7 - column : column))}${flipped ? row + 1 : 8 - row}`
}
