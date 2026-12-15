import { useState } from 'react'
import { api } from '../api'
import type { User } from '../types'
import Icon from '../components/Icon'

export default function Login({onLogin, connectionError, onRetry, notice = ""}: {onLogin: (user: User) => void, connectionError: string, onRetry: () => void, notice?: string})
{
    const [email, setEmail] = useState("")
    const [password, setPassword] = useState("")
    const [visible, setVisible] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState("")

    async function login(event: React.FormEvent)
    {
        event.preventDefault()
        setLoading(true)
        setError("")

        try
        {
            onLogin(await api<User>("/auth/login", {method: "POST", body: {email: email.trim(), password}}))
        }
        catch (err)
        {
            setError(err instanceof Error ? err.message : "Logowanie nie powiodło się.")
        }
        finally
        {
            setLoading(false)
        }
    }

    return <main className="login-page">
        <div className="login-brand"><img src="/assets/app-icon.png" alt="" /><span>chess<span>learning</span></span></div>
        <section className="login-card" aria-labelledby="login-heading"><span className="eyebrow">TWÓJ KOLEJNY DOBRY RUCH</span><h1 id="login-heading">Dobrze Cię widzieć.</h1><p>Zaloguj się i wróć do swoich debiutów.</p>
            <form onSubmit={login}>
                {notice && <p className="form-notice" role="status">{notice}</p>}
                <label htmlFor="login-email">Adres e-mail</label><input id="login-email" type="email" autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} placeholder="twoj@email.pl" required />
                <label htmlFor="login-password">Hasło</label><div className="password-field"><input id="login-password" type={visible ? "text" : "password"} autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} placeholder="Wpisz hasło" required /><button type="button" className="icon-button" aria-label={visible ? "Ukryj hasło" : "Pokaż hasło"} aria-pressed={visible} onClick={() => setVisible(!visible)}><Icon name="eye" /></button></div>
                {(error || connectionError) && <div className="form-error" role="alert">{error || connectionError}{connectionError && <button type="button" className="text-button" onClick={onRetry}>Spróbuj połączyć ponownie</button>}</div>}
                <button className="primary-button login-submit" disabled={loading}>{loading ? "Logowanie…" : "Zaloguj się"}{!loading && <Icon name="arrow" size={18} />}</button>
            </form>
            <div className="auth-links"><a href="#/forgot-password">Nie pamiętasz hasła?</a></div>
            <p className="login-caption">Mniej zapamiętywania. Więcej rozumienia.</p>
        </section>
        <span className="login-footer">Debiuty krok po kroku. Po polsku.</span>
    </main>
}
