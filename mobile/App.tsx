import { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, Modal, Pressable, ScrollView, StatusBar, StyleSheet, Switch, Text, View } from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import * as SecureStore from 'expo-secure-store'
import { ApiError, logout, restoreSession } from './src/api'
import type { Appearance, User } from './src/types'
import Login from './src/pages/Login'
import Workspace from './src/pages/Workspace'
import { Button } from './src/components/Form'
import { boards } from './src/components/Chessboard'

const defaultAppearance: Appearance = {board: "slate", pieces: "neo", coordinates: true, highlight: true, flipped: false}
const appearanceKey = "chesslearning.appearance.v1"

export default function App()
{
    const [user, setUser] = useState<User | null>(null)
    const [checking, setChecking] = useState(true)
    const [connectionError, setConnectionError] = useState("")
    const [attempt, setAttempt] = useState(0)
    const [settings, setSettings] = useState(false)
    const [training, setTraining] = useState(false)
    const [busy, setBusy] = useState(false)
    const [appearance, setAppearance] = useState<Appearance>(defaultAppearance)
    const [appearanceReady, setAppearanceReady] = useState(false)

    useEffect(() => {
        SecureStore.getItemAsync(appearanceKey).then(value => {
            if (!value) return
            const saved = JSON.parse(value)
            if (saved && ["slate", "blue", "wood", "forest"].includes(saved.board) && ["neo", "alpha", "wood"].includes(saved.pieces) && [saved.coordinates, saved.highlight, saved.flipped].every(value => typeof value === "boolean")) setAppearance(saved)
        }).catch(() => {}).finally(() => setAppearanceReady(true))
    }, [])

    useEffect(() => {
        if (appearanceReady) void SecureStore.setItemAsync(appearanceKey, JSON.stringify(appearance)).catch(() => {})
    }, [appearance, appearanceReady])

    useEffect(() => {
        let active = true
        setChecking(true)
        setConnectionError("")
        restoreSession().then(result => {if (active) setUser(result)})
            .catch(err => {if (active) setConnectionError(err.message)})
            .finally(() => {if (active) setChecking(false)})
        return () => {active = false}
    }, [attempt])

    const handleError = useCallback((err: unknown) => {
        if (err instanceof ApiError && err.status === 401) setUser(null)
        if (err instanceof ApiError && err.code === "PASSWORD_CHANGE_REQUIRED") setUser(current => current ? {...current, mustChangePassword: true} : null)
    }, [])

    async function signOut()
    {
        setBusy(true)
        setConnectionError("")
        try {await logout(); setUser(null); setSettings(false)}
        catch (err) {setConnectionError(err instanceof Error ? err.message : "Nie udało się wylogować."); throw err}
        finally {setBusy(false)}
    }

    return <SafeAreaProvider><SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="light-content" />
        {checking ? <View style={styles.center}><ActivityIndicator color="#82aaff" /><Text style={styles.muted}>Wczytuję…</Text></View> : connectionError && !user ? <View style={styles.center}><Text accessibilityRole="alert" style={styles.error}>{connectionError}</Text><Button title="Spróbuj ponownie" onPress={() => setAttempt(current => current + 1)} /></View> : !user || user.mustChangePassword ? <Login key={user?.email ?? "login"} user={user} onLogin={setUser} onLogout={signOut} /> : <>
            {!training && <View style={styles.header}><Text accessibilityRole="header" style={styles.brand}>chess<Text style={styles.mutedBrand}>learning</Text></Text><Pressable accessibilityRole="button" accessibilityLabel="Ustawienia" style={styles.headerButton} onPress={() => setSettings(true)}><Text style={styles.headerButtonText}>☰</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Wyloguj się" disabled={busy} style={styles.headerButton} onPress={() => void signOut().catch(() => {})}><Text style={styles.headerButtonText}>↪</Text></Pressable></View>}
            {connectionError ? <Text accessibilityRole="alert" style={styles.error}>{connectionError}</Text> : null}
            <Workspace key={user.email} appearance={appearance} onAppearanceChange={setAppearance} onSettings={() => setSettings(true)} onError={handleError} onTrainingChange={setTraining} />
        </>}
        <Modal visible={settings && Boolean(user)} animationType="slide" onRequestClose={() => setSettings(false)}>
            <SafeAreaView style={styles.safeArea}><ScrollView contentContainerStyle={styles.settings}>
                <Text accessibilityRole="header" style={styles.settingsTitle}>Wygląd szachownicy</Text>
                <Text style={styles.label}>Kolor szachownicy</Text>
                <View style={styles.options}>{Object.entries(boards).map(([key, colors]) => <Pressable key={key} accessibilityRole="radio" accessibilityState={{checked: appearance.board === key}} accessibilityLabel={{slate: "Łupek", blue: "Błękit", wood: "Drewno", forest: "Las"}[key]} onPress={() => setAppearance(current => ({...current, board: key as Appearance["board"]}))} style={[styles.option, appearance.board === key && styles.chosen]}><View style={[styles.swatch, {backgroundColor: colors.light}]} /><View style={[styles.swatch, {backgroundColor: colors.dark}]} /></Pressable>)}</View>
                <Text style={styles.label}>Figury</Text>
                <View style={styles.options}>{(["neo", "alpha", "wood"] as const).map(key => <Pressable key={key} accessibilityRole="radio" accessibilityState={{checked: appearance.pieces === key}} onPress={() => setAppearance(current => ({...current, pieces: key}))} style={[styles.option, appearance.pieces === key && styles.chosen]}><Text style={styles.optionText}>{{neo: "Neo", alpha: "Alpha", wood: "Drewno"}[key]}</Text></Pressable>)}</View>
                {([["coordinates", "Współrzędne"], ["highlight", "Ostatni ruch"], ["flipped", "Obrócona szachownica"]] as const).map(([key, label]) => <View style={styles.toggle} key={key}><Text style={styles.label}>{label}</Text><Switch accessibilityLabel={label} value={appearance[key]} onValueChange={value => setAppearance(current => ({...current, [key]: value}))} trackColor={{true: "#668bd9"}} /></View>)}
                <Button title="Gotowe" onPress={() => setSettings(false)} />
            </ScrollView></SafeAreaView>
        </Modal>
    </SafeAreaView></SafeAreaProvider>
}

const styles = StyleSheet.create({
    safeArea: {flex: 1, backgroundColor: "#222429"},
    center: {flex: 1, justifyContent: "center", alignItems: "center", gap: 20, padding: 24},
    muted: {color: "#a0a9ba", fontSize: 14},
    error: {color: "#edacaa", fontSize: 13, lineHeight: 22, padding: 12},
    header: {flexDirection: "row", alignItems: "center", paddingHorizontal: 12, minHeight: 58, borderBottomWidth: 1, borderColor: "#363940", backgroundColor: "#292b31"},
    brand: {flex: 1, fontSize: 22, color: "#e2e4e9", fontWeight: "700"},
    mutedBrand: {color: "#b3bed1", fontWeight: "400"},
    headerButton: {minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center"},
    headerButtonText: {color: "#b8c5dd", fontSize: 24},
    settings: {padding: 24, gap: 16, width: "100%", maxWidth: 600, alignSelf: "center"},
    settingsTitle: {fontSize: 24, fontWeight: "600", color: "#e2e4e9"},
    label: {color: "#bec7d6", fontSize: 14},
    options: {flexDirection: "row", flexWrap: "wrap", gap: 10},
    option: {borderWidth: 2, borderColor: "#454c58", borderRadius: 8, minHeight: 48, minWidth: 76, flexDirection: "row", padding: 6, alignItems: "center", justifyContent: "center"},
    chosen: {borderColor: "#8aaef6", backgroundColor: "#3e4c64"},
    optionText: {color: "#dce5f6", fontSize: 14, paddingHorizontal: 8},
    swatch: {width: 30, height: 32},
    toggle: {flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16, minHeight: 52}
})
