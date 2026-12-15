import { Platform } from 'react-native'
import * as SecureStore from 'expo-secure-store'
import type { User } from './types'

const baseUrl = (process.env.EXPO_PUBLIC_API_URL ?? (Platform.OS === "android" ? "http://10.0.2.2:3000/api" : "http://127.0.0.1:3000/api")).replace(/\/$/, "")
const tokenKey = "chesslearning.refresh-token.v1"
let accessToken = ""
let refreshRequest: Promise<User | null> | null = null
let sessionVersion = 0

interface AuthResult {
    user: User;
    accessToken: string;
    refreshToken: string;
}

export class ApiError extends Error
{
    constructor(message: string, public status: number, public code?: string)
    {
        super(message)
    }
}

async function request<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T>
{
    const controller = new AbortController()
    const abort = () => controller.abort()
    signal?.addEventListener("abort", abort)
    if (signal?.aborted) controller.abort()
    const timer = setTimeout(abort, 15000)
    try
    {
        const response = await fetch(`${baseUrl}${path}`, {
            method: body === undefined ? "GET" : "POST",
            headers: {Accept: "application/json", ...(body === undefined ? {} : {"Content-Type": "application/json"}), ...(accessToken ? {Authorization: `Bearer ${accessToken}`} : {})},
            body: body === undefined ? undefined : JSON.stringify(body),
            signal: controller.signal
        })
        const result = await response.json().catch(() => null)
        if (!response.ok || result?.success !== true) throw new ApiError(result?.message ?? "Nie udało się wykonać operacji.", response.status, result?.code)
        return result.data as T
    }
    catch (err)
    {
        if (err instanceof ApiError || signal?.aborted) throw err
        throw new ApiError("Nie udało się połączyć. Sprawdź połączenie i spróbuj ponownie.", 0)
    }
    finally
    {
        clearTimeout(timer)
        signal?.removeEventListener("abort", abort)
    }
}

async function saveSession(result: AuthResult, version: number)
{
    if (version !== sessionVersion) return null
    await SecureStore.setItemAsync(tokenKey, result.refreshToken)
    if (version !== sessionVersion) return null
    accessToken = result.accessToken
    return result.user
}

export function restoreSession(): Promise<User | null>
{
    if (refreshRequest) return refreshRequest
    const version = sessionVersion
    refreshRequest = (async () => {
        const refreshToken = await SecureStore.getItemAsync(tokenKey)
        if (!refreshToken) return null
        try
        {
            const result = await request<AuthResult>("/auth/mobile/refresh", {refreshToken})
            return await saveSession(result, version)
        }
        catch (err)
        {
            if (err instanceof ApiError && err.status === 401 && version === sessionVersion)
            {
                accessToken = ""
                await SecureStore.deleteItemAsync(tokenKey)
                return null
            }
            throw err
        }
    })().finally(() => {refreshRequest = null})
    return refreshRequest
}

export async function api<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T>
{
    try {return await request<T>(path, body, signal)}
    catch (err)
    {
        if (!(err instanceof ApiError) || err.status !== 401 || ["/auth/mobile/login", "/auth/mobile/refresh", "/auth/mobile/logout", "/auth/forgot-password"].includes(path)) throw err
        if (!await restoreSession()) throw err
        return request<T>(path, body, signal)
    }
}

export async function login(email: string, password: string)
{
    const version = ++sessionVersion
    return saveSession(await request<AuthResult>("/auth/mobile/login", {email, password}), version)
}

export async function changePassword(currentPassword: string, newPassword: string)
{
    const result = await api<AuthResult>("/auth/mobile/change-password", {currentPassword, newPassword})
    return saveSession(result, ++sessionVersion)
}

export async function logout()
{
    const refreshToken = await SecureStore.getItemAsync(tokenKey)
    await request("/auth/mobile/logout", {refreshToken})
    ++sessionVersion
    accessToken = ""
    await SecureStore.deleteItemAsync(tokenKey)
}
