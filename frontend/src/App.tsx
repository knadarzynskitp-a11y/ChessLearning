import { useCallback, useEffect, useState } from 'react'
import { api, ApiError } from './api'
import type { Appearance, Page, User } from './types'
import Login from './pages/Login'
import Workspace from './pages/Workspace'
import Settings from './components/Settings'
import Icon from './components/Icon'
import ChangePassword from './pages/ChangePassword'
import PasswordRecovery from './pages/PasswordRecovery'

const defaultAppearance: Appearance = {board: "slate", pieces: "neo", coordinates: true, highlight: true, flipped: false}

function readAppearance(): Appearance
{
    try
    {
        const saved = JSON.parse(localStorage.getItem("chesslearning.appearance.v1") ?? "null")
        if (!saved) return defaultAppearance
        return {
            board: ["slate", "blue", "wood", "forest"].includes(saved.board) ? saved.board : "slate",
            pieces: ["neo", "alpha", "wood"].includes(saved.pieces) ? saved.pieces : "neo",
            coordinates: typeof saved.coordinates === "boolean" ? saved.coordinates : true,
            highlight: typeof saved.highlight === "boolean" ? saved.highlight : true,
            flipped: typeof saved.flipped === "boolean" ? saved.flipped : false
        }
    }
    catch
    {
        return defaultAppearance
    }
}

function readPage(): Page
{
    try
    {
        const parts = window.location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent)
        if (parts[0] === "courses" && parts[1] && parts[2] === "lessons" && parts[3]) return {name: "lesson", courseId: parts[1], lessonId: parts[3]}
        if (parts[0] === "courses" && parts[1]) return {name: "course", courseId: parts[1]}
    }
    catch
    {
    }
    return {name: "courses"}
}

function readAuthPage(): {mode: "forgot" | "reset", token: string} | null
{
    const [path, query] = window.location.hash.replace(/^#\/?/, "").split("?")
    if (path === "forgot-password") return {mode: "forgot", token: ""}
    if (path === "reset-password") return {mode: "reset", token: new URLSearchParams(query).get("token") ?? ""}
    return null
}

export default function App()
{
    const [page, setPage] = useState<Page>(readPage)
    const [authPage, setAuthPage] = useState(readAuthPage)
    const [loginNotice, setLoginNotice] = useState("")
    const [appearance, setAppearance] = useState<Appearance>(readAppearance)
    const [settingsOpen, setSettingsOpen] = useState(false)
    const [user, setUser] = useState<User | null>(null)
    const [checking, setChecking] = useState(true)
    const [connectionError, setConnectionError] = useState("")
    const [sessionAttempt, setSessionAttempt] = useState(0)
    const [logoutError, setLogoutError] = useState("")
    const expireSession = useCallback(() => setUser(null), [])

    useEffect(() => {
        function changePage() { setPage(readPage()); setAuthPage(readAuthPage()) }
        window.addEventListener("hashchange", changePage)
        return () => window.removeEventListener("hashchange", changePage)
    }, [])

    useEffect(() => {
        function requirePassword() { setUser(current => current ? {...current, mustChangePassword: true} : null) }
        window.addEventListener("chesslearning:password-required", requirePassword)
        return () => window.removeEventListener("chesslearning:password-required", requirePassword)
    }, [])

    useEffect(() => {
        try { localStorage.setItem("chesslearning.appearance.v1", JSON.stringify(appearance)) } catch {}
    }, [appearance])

    useEffect(() => {
        const controller = new AbortController()
        setChecking(true)
        setConnectionError("")
        api<User>("/auth/logged", {signal: controller.signal})
            .then(setUser)
            .catch(err => {
                if (!controller.signal.aborted && !(err instanceof ApiError && err.status === 401)) setConnectionError(err.message)
            })
            .finally(() => { if (!controller.signal.aborted) setChecking(false) })
        return () => controller.abort()
    }, [sessionAttempt])

    async function logout()
    {
        setLogoutError("")
        try
        {
            await api("/auth/logout", {method: "POST"})
            setUser(null)
            setSettingsOpen(false)
        }
        catch (err)
        {
            setLogoutError(err instanceof Error ? err.message : "Nie udało się wylogować.")
        }
    }

    if (authPage) return <PasswordRecovery key={`${authPage.mode}-${authPage.token}`} mode={authPage.mode} token={authPage.token} onReset={message => {setUser(null); setLoginNotice(message); window.location.replace("#/")}} />
    if (checking) return <div className="session-loading" role="status"><img src="/assets/app-icon.png" alt="" /><span>Wczytywanie…</span></div>
    if (!user) return <Login onLogin={setUser} connectionError={connectionError} onRetry={() => setSessionAttempt(sessionAttempt + 1)} notice={loginNotice} />
    if (user.mustChangePassword) return <ChangePassword user={user} onChange={setUser} onLogout={logout} logoutError={logoutError} />

    const panelHeader = <>
        <header className="app-header"><a className="brand" href="#/" aria-label="Chesslearning — kursy"><img src="/assets/app-icon.png" alt="" /><span>chess<span>learning</span></span></a><div className="header-actions"><button className="header-button" onClick={() => setSettingsOpen(true)} aria-label="Ustawienia" title="Ustawienia"><Icon name="settings" /></button><button className="icon-button" onClick={logout} aria-label="Wyloguj się" title={`Wyloguj ${user.email}`}><Icon name="logout" /></button></div></header>
        {logoutError && <p className="global-error" role="alert">{logoutError}</p>}
    </>

    return <div className="app-shell">
        <Workspace page={page} appearance={appearance} onAppearanceChange={setAppearance} onSettings={() => setSettingsOpen(true)} onSessionExpired={expireSession} header={panelHeader} />
        {settingsOpen && <Settings appearance={appearance} onChange={setAppearance} onClose={() => setSettingsOpen(false)} />}
    </div>
}
