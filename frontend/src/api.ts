export class ApiError extends Error
{
    status: number

    constructor(message: string, status: number)
    {
        super(message)
        this.status = status
    }
}

let refreshRequest: Promise<boolean> | null = null

export async function api<T>(path: string, options: {method?: string, body?: unknown, signal?: AbortSignal} = {}, retry = true): Promise<T>
{
    const response = await fetch(`/api${path}`, {
        method: options.method ?? "GET",
        headers: options.body === undefined ? {"Accept": "application/json"} : {"Accept": "application/json", "Content-Type": "application/json"},
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        credentials: "include",
        signal: options.signal
    })

    const publicAuth = ["/auth/login", "/auth/refresh", "/auth/logout", "/auth/forgot-password", "/auth/reset-password"]
    if (response.status === 401 && retry && !publicAuth.includes(path))
    {
        refreshRequest ??= fetch("/api/auth/refresh", {method: "POST", credentials: "include"})
            .then(result => result.ok)
            .catch(() => false)
            .finally(() => {refreshRequest = null})
        if (await refreshRequest) return api<T>(path, options, false)
    }

    const result = await response.json().catch(() => null)

    if (!response.ok || result?.success !== true)
    {
        if (response.status === 403 && result?.code === "PASSWORD_CHANGE_REQUIRED") window.dispatchEvent(new Event("chesslearning:password-required"))
        throw new ApiError(result?.message ?? result?.errormessage ?? "Nie udało się połączyć z serwerem.", response.status)
    }

    return result.data as T
}

const pluralRules = new Intl.PluralRules("pl")

export function formatCount(value: number, forms: [string, string, string])
{
    const category = pluralRules.select(value)
    return `${value} ${forms[category === "one" ? 0 : category === "few" ? 1 : 2]}`
}
