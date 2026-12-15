import { test } from 'node:test'
import assert from 'node:assert/strict'
import { boardPoint, boardSquare } from '../src/components/boardTouch.ts'

test('Dotyk pionka trafia w e2 niezależnie od paska systemowego i nagłówka', () => {
    for (const size of [240, 304, 374, 400])
    {
        for (const offset of [0, 24, 58, 96])
        {
            const cell = size / 8
            const start = {locationX: 4.5 * cell, locationY: 6.5 * cell, pageX: 20 + 4.5 * cell, pageY: 200 + offset + 6.5 * cell}
            assert.equal(boardSquare(start.locationX, start.locationY, size, false), 'e2')
            const tap = boardPoint(start, start)
            assert.equal(boardSquare(tap.x, tap.y, size, false), 'e2')
            const drop = boardPoint(start, {pageX: start.pageX, pageY: start.pageY - 2 * cell})
            assert.equal(boardSquare(drop.x, drop.y, size, false), 'e4')
        }
    }
})

test('Wszystkie pola zachowują poprawne współrzędne po obróceniu planszy', () => {
    const size = 320
    for (const flipped of [false, true])
    {
        for (let row = 0; row < 8; row++)
        {
            for (let column = 0; column < 8; column++)
            {
                const expected = `${String.fromCharCode(97 + (flipped ? 7 - column : column))}${flipped ? row + 1 : 8 - row}`
                assert.equal(boardSquare((column + .5) * 40, (row + .5) * 40, size, flipped), expected)
            }
        }
    }
    assert.equal(boardSquare(-1, 200, size, false), null)
    assert.equal(boardSquare(100, size, size, false), null)
    assert.equal(boardSquare(100, 100, 0, false), null)
})
