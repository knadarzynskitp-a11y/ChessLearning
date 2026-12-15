import { useEffect, useRef } from 'react'
import type { Appearance } from '../types'
import { boardThemes } from './Chessboard'
import Piece from './Piece'
import Icon from './Icon'

export default function Settings({appearance, onChange, onClose}: {appearance: Appearance, onChange: (value: Appearance) => void, onClose: () => void})
{
    const dialog = useRef<HTMLDialogElement>(null)

    useEffect(() => {
        const element = dialog.current
        element?.showModal()
        return () => element?.close()
    }, [])

    return <dialog ref={dialog} aria-labelledby="settings-title" className="settings-dialog" onCancel={onClose} onClick={event => { if (event.target === event.currentTarget) onClose() }}>
        <div className="settings-header"><div><span className="eyebrow">TWÓJ WYGLĄD</span><h2 id="settings-title">Ustawienia szachownicy</h2></div><button className="icon-button" onClick={onClose} aria-label="Zamknij ustawienia"><Icon name="close" /></button></div>
        <fieldset><legend>Motyw szachownicy</legend><div className="theme-options">{Object.entries(boardThemes).map(([id, theme]) => <button key={id} type="button" className={`theme-option ${appearance.board === id ? "chosen" : ""}`} aria-pressed={appearance.board === id} onClick={() => onChange({...appearance, board: id as Appearance["board"]})}><span className="theme-swatch" style={{background: `conic-gradient(${theme.light} 25%, ${theme.dark} 0 50%, ${theme.light} 0 75%, ${theme.dark} 0) 0 0 / 28px 28px`}} /><span>{theme.name}</span></button>)}</div></fieldset>
        <fieldset><legend>Zestaw figur</legend><div className="piece-options">{([ ["neo", "Neo"], ["alpha", "Alpha"], ["wood", "Drewniane"] ] as const).map(([id, name]) => <button type="button" key={id} className={`piece-option ${appearance.pieces === id ? "chosen" : ""}`} aria-pressed={appearance.pieces === id} onClick={() => onChange({...appearance, pieces: id})}><span><Piece piece="N" style={id} /><Piece piece="P" style={id} /></span>{name}</button>)}</div></fieldset>
        <label className="setting-toggle"><span>Współrzędne pól</span><input type="checkbox" checked={appearance.coordinates} onChange={event => onChange({...appearance, coordinates: event.target.checked})} /></label>
        <label className="setting-toggle"><span>Podświetlenie ostatniego ruchu</span><input type="checkbox" checked={appearance.highlight} onChange={event => onChange({...appearance, highlight: event.target.checked})} /></label>
        <p className="settings-note">Zmiany zapisują się automatycznie na tym urządzeniu.</p>
        <button type="button" className="primary-button settings-done" onClick={onClose}>Gotowe</button>
    </dialog>
}
