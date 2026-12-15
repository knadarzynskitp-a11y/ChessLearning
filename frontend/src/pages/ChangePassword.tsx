import { useState } from 'react'
import { api } from '../api'
import type { User } from '../types'

export default function ChangePassword({user, onChange, onLogout, logoutError}: {user: User, onChange: (user: User) => void, onLogout: () => void, logoutError: string})
{
    const [currentPassword, setCurrentPassword] = useState("")
    const [newPassword, setNewPassword] = useState("")
    const [confirmation, setConfirmation] = useState("")
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState("")

    async function submit(event: React.FormEvent)
    {
        event.preventDefault()
        if (newPassword !== confirmation) { setError("Nowe hasła muszą być takie same."); return }
        setLoading(true)
        setError("")
        try
        {
            onChange(await api<User>("/auth/change-password", {method: "POST", body: {currentPassword, newPassword}}))
        }
        catch (err)
        {
            setError(err instanceof Error ? err.message : "Nie udało się zmienić hasła.")
        }
        finally
        {
            setLoading(false)
        }
    }

    return <main className="login-page">
        <div className="login-brand"><img src="/assets/app-icon.png" alt="" /><span>chess<span>learning</span></span></div>
        <section className="login-card" aria-labelledby="change-heading">
            <span className="eyebrow">PIERWSZE LOGOWANIE</span><h1 id="change-heading">Ustaw własne hasło.</h1><p>Hasło do konta {user.email} jest tymczasowe. Zmień je, aby rozpocząć naukę.</p>
            <form className="password-form" onSubmit={submit}>
                <label htmlFor="current-password">Hasło tymczasowe</label><input id="current-password" type="password" autoComplete="current-password" value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} required maxLength={1024} />
                <label htmlFor="new-password">Nowe hasło</label><input id="new-password" type="password" autoComplete="new-password" value={newPassword} onChange={event => setNewPassword(event.target.value)} required minLength={12} maxLength={72} aria-describedby="password-guidance" />
                <p id="password-guidance" className="password-guidance">Co najmniej 12 znaków. Wybierz hasło inne niż tymczasowe.</p>
                <label htmlFor="confirm-password">Powtórz nowe hasło</label><input id="confirm-password" type="password" autoComplete="new-password" value={confirmation} onChange={event => setConfirmation(event.target.value)} required minLength={12} maxLength={72} />
                {(error || logoutError) && <p className="form-error" role="alert">{error || logoutError}</p>}
                <button className="primary-button login-submit" disabled={loading}>{loading ? "Zmieniam hasło…" : "Zapisz hasło i rozpocznij"}</button>
            </form>
            <div className="auth-links"><a href="#/forgot-password">Nie pamiętasz hasła?</a><button type="button" className="text-button" onClick={onLogout} disabled={loading}>Wyloguj się</button></div>
        </section>
    </main>
}
