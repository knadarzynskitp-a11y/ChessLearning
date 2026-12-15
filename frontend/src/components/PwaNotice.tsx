import { useEffect, useRef, useState } from 'react'

interface InstallEvent extends Event {
    prompt(): Promise<void>;
    userChoice: Promise<{outcome: "accepted" | "dismissed"}>;
}

function standalone()
{
    return window.matchMedia("(display-mode: standalone)").matches || Boolean((navigator as Navigator & {standalone?: boolean}).standalone)
}

function dismissedRecently()
{
    try {return Date.now() - Number(localStorage.getItem("chesslearning.install-dismissed.v1") ?? 0) < 7 * 24 * 60 * 60 * 1000}
    catch {return false}
}

export default function PwaNotice()
{
    const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null)
    const [installed, setInstalled] = useState(standalone)
    const [dismissed, setDismissed] = useState(dismissedRecently)
    const [instructions, setInstructions] = useState(false)
    const [waiting, setWaiting] = useState<ServiceWorker | null>(null)
    const [updateDismissed, setUpdateDismissed] = useState(false)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState("")
    const reloadRequested = useRef(false)
    const updateTimer = useRef<number | null>(null)
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)

    useEffect(() => {
        function beforeInstall(event: Event) {event.preventDefault(); setInstallEvent(event as InstallEvent)}
        function installedApp() {setInstalled(true); setInstallEvent(null)}
        const media = window.matchMedia("(display-mode: standalone)")
        function changed() {setInstalled(standalone())}
        window.addEventListener("beforeinstallprompt", beforeInstall)
        window.addEventListener("appinstalled", installedApp)
        media.addEventListener("change", changed)
        return () => {window.removeEventListener("beforeinstallprompt", beforeInstall); window.removeEventListener("appinstalled", installedApp); media.removeEventListener("change", changed)}
    }, [])

    useEffect(() => {
        if (!import.meta.env.PROD || !window.isSecureContext || !("serviceWorker" in navigator)) return
        let active = true
        let registration: ServiceWorkerRegistration | undefined
        let installing: ServiceWorker | null = null
        function foundUpdate()
        {
            if (registration?.waiting && navigator.serviceWorker.controller && active) {setWaiting(registration.waiting); setUpdateDismissed(false)}
        }
        function changedState() {foundUpdate()}
        function updateFound()
        {
            installing?.removeEventListener("statechange", changedState)
            installing = registration?.installing ?? null
            installing?.addEventListener("statechange", changedState)
        }
        function controllerChanged()
        {
            if (reloadRequested.current) window.location.reload()
        }
        function checkUpdate() {if (document.visibilityState === "visible") void registration?.update().catch(() => {})}
        navigator.serviceWorker.addEventListener("controllerchange", controllerChanged)
        document.addEventListener("visibilitychange", checkUpdate)
        const interval = window.setInterval(checkUpdate, 15 * 60 * 1000)
        navigator.serviceWorker.register("/sw.js", {updateViaCache: "none"}).then(result => {
            if (!active) return
            registration = result
            registration.addEventListener("updatefound", updateFound)
            updateFound()
            foundUpdate()
        }).catch(() => {})
        return () => {
            active = false
            window.clearInterval(interval)
            if (updateTimer.current !== null) window.clearTimeout(updateTimer.current)
            registration?.removeEventListener("updatefound", updateFound)
            installing?.removeEventListener("statechange", changedState)
            navigator.serviceWorker.removeEventListener("controllerchange", controllerChanged)
            document.removeEventListener("visibilitychange", checkUpdate)
        }
    }, [])

    function dismissInstall()
    {
        setDismissed(true)
        try {localStorage.setItem("chesslearning.install-dismissed.v1", String(Date.now()))} catch {}
    }

    async function install()
    {
        if (!installEvent) {setInstructions(true); return}
        setBusy(true)
        setError("")
        try
        {
            await installEvent.prompt()
            const choice = await installEvent.userChoice
            setInstallEvent(null)
            if (choice.outcome === "accepted") setInstalled(true)
            else dismissInstall()
        }
        catch {setError("Nie udało się otworzyć instalacji. Spróbuj ponownie.")}
        finally {setBusy(false)}
    }

    function update()
    {
        if (!waiting) return
        reloadRequested.current = true
        setBusy(true)
        setError("")
        waiting.postMessage({type: "SKIP_WAITING"})
        updateTimer.current = window.setTimeout(() => {reloadRequested.current = false; setBusy(false); setError("Nie udało się zastosować aktualizacji. Spróbuj ponownie.")}, 15000)
    }

    if (waiting && !updateDismissed) return <aside className="pwa-notice" aria-label="Aktualizacja aplikacji"><div><strong>Dostępna aktualizacja</strong><p>Odśwież aplikację po zakończeniu lekcji.</p>{error && <p role="alert">{error}</p>}</div><div className="pwa-actions"><button className="primary-button" onClick={update} disabled={busy}>{busy ? "Aktualizuję…" : "Zaktualizuj"}</button><button className="text-button" onClick={() => setUpdateDismissed(true)} disabled={busy}>Później</button></div></aside>
    if (installed || dismissed || (!installEvent && !(ios && window.isSecureContext))) return null
    return <aside className="pwa-notice" aria-label="Instalacja aplikacji"><div><strong>Chesslearning na Twoim ekranie</strong><p>{instructions ? "Otwórz menu Udostępnij i wybierz „Dodaj do ekranu początkowego”. Jeśli tej opcji nie ma, otwórz stronę w Safari." : "Dodaj aplikację do ekranu początkowego i wracaj do lekcji jednym dotknięciem."}</p>{error && <p role="alert">{error}</p>}</div><div className="pwa-actions">{!instructions && <button className="primary-button" onClick={() => void install()} disabled={busy}>{ios && !installEvent ? "Jak zainstalować" : "Zainstaluj"}</button>}<button className="text-button" onClick={dismissInstall}>Później</button></div></aside>
}
