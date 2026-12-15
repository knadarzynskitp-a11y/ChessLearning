import { useState } from 'react'
import { api } from '../api'

export default function PasswordRecovery({mode, token, onReset}: {mode: "forgot" | "reset", token: string, onReset: (message: string) => void})
{
    const [email, setEmail] = useState("")
    const [password, setPassword] = useState("")
    const [confirmation, setConfirmation] = useState("")
    const [loading, setLoading] = useState(false)
    const [message, setMessage] = useState("")
    const [error, setError] = useState("")
    const validLink = mode === "forgot" || /^[A-Za-z0-9_-]{43}$/.test(token)

    async function submit(event: React.FormEvent)
    {
        event.preventDefault()
        if (mode === "reset" && password !== confirmation) { setError("Nowe hasła muszą być takie same."); return }
        setLoading(true)
        setError("")
        setMessage("")
        try
        {
            if (mode === "forgot")
            {
                const result = await api<{message: string}>("/auth/forgot-password", {method: "POST", body: {email: email.trim()}})
                setMessage(result.message)
            }
            else
            {
                const result = await api<{message: string}>("/auth/reset-password", {method: "POST", body: {token, newPassword: password}})
                onReset(result.message)
            }
        }
        catch (err)
        {
            setError(err instanceof Error ? err.message : "Nie udało się wykonać operacji.")
        }
        finally
        {
            setLoading(false)
        }
    }

    return <main className="login-page">
        <div className="login-brand"><img src="/assets/app-icon.png" alt="" /><span>chess<span>learning</span></span></div>
        <section className="login-card" aria-labelledby="recovery-heading">
            <span className="eyebrow">WRÓĆ DO SWOICH DEBIUTÓW</span><h1 id="recovery-heading">{mode === "forgot" ? "Odzyskaj dostęp." : "Ustaw nowe hasło."}</h1>
            <p>{mode === "forgot" ? "Podaj adres konta. Wyślemy Ci link do zmiany hasła." : "Wpisz nowe hasło do swojego konta. Link możesz wykorzystać tylko raz."}</p>
            {!validLink ? <p className="form-error" role="alert">Link jest nieprawidłowy. Poproś o nowy link do zmiany hasła.</p> : <form className="password-form" onSubmit={submit}>
                {mode === "forgot" ? <><label htmlFor="recovery-email">Adres e-mail</label><input id="recovery-email" type="email" autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} required maxLength={254} /></> : <>
                    <label htmlFor="reset-password">Nowe hasło</label><input id="reset-password" type="password" autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} required minLength={12} maxLength={72} aria-describedby="reset-guidance" />
                    <p id="reset-guidance" className="password-guidance">Co najmniej 12 znaków. Wybierz hasło inne niż poprzednie.</p>
                    <label htmlFor="reset-confirmation">Powtórz nowe hasło</label><input id="reset-confirmation" type="password" autoComplete="new-password" value={confirmation} onChange={event => setConfirmation(event.target.value)} required minLength={12} maxLength={72} />
                </>}
                {message && <p className="form-notice" role="status">{message}</p>}
                {error && <p className="form-error" role="alert">{error}</p>}
                <button className="primary-button login-submit" disabled={loading}>{loading ? "Chwila…" : mode === "forgot" ? "Wyślij link" : "Zapisz nowe hasło"}</button>
            </form>}
            <div className="auth-links"><a href="#/">Wróć do logowania</a>{mode === "reset" && <a href="#/forgot-password">Poproś o nowy link</a>}</div>
        </section>
    </main>
}
