import { useState } from 'react'
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native'
import { api, changePassword, login } from '../api'
import type { User } from '../types'
import { Button, Field } from '../components/Form'

export default function Login({user, onLogin, onLogout}: {user: User | null, onLogin: (user: User | null) => void, onLogout: () => Promise<void>})
{
    const [email, setEmail] = useState("")
    const [password, setPassword] = useState("")
    const [newPassword, setNewPassword] = useState("")
    const [repeatPassword, setRepeatPassword] = useState("")
    const [forgot, setForgot] = useState(false)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState("")
    const [notice, setNotice] = useState("")

    async function submit()
    {
        setError("")
        setNotice("")
        if (user && (newPassword.length < 12 || newPassword !== repeatPassword)) {setError("Nowe hasło musi mieć co najmniej 12 znaków. Oba nowe hasła muszą być jednakowe."); return}
        setBusy(true)
        try
        {
            if (user) onLogin(await changePassword(password, newPassword))
            else if (forgot) setNotice((await api<{message: string}>("/auth/forgot-password", {email})).message)
            else onLogin(await login(email, password))
        }
        catch (err) {setError(err instanceof Error ? err.message : "Nie udało się wykonać operacji.")}
        finally {setBusy(false)}
    }

    return <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
            <View style={styles.brand}><Image source={require('../../assets/app-icon.png')} style={styles.logo} /><Text style={styles.brandText}>chess<Text style={styles.muted}>learning</Text></Text></View>
            <View style={styles.card}>
                <Text accessibilityRole="header" style={styles.title}>{user ? "Zmień hasło tymczasowe" : forgot ? "Odzyskaj dostęp" : "Witaj przy szachownicy"}</Text>
                <Text style={styles.description}>{user ? user.email : forgot ? "Wyślemy Ci link do ustawienia nowego hasła." : "Zaloguj się i poznaj debiuty ruch po ruchu."}</Text>
                {notice ? <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text> : null}
                {!user && <Field label="E-mail" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" />}
                {!forgot && <Field label={user ? "Obecne hasło" : "Hasło"} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="current-password" />}
                {user && <><Field label="Nowe hasło" value={newPassword} onChangeText={setNewPassword} secureTextEntry autoCapitalize="none" autoComplete="new-password" /><Field label="Powtórz nowe hasło" value={repeatPassword} onChangeText={setRepeatPassword} secureTextEntry autoCapitalize="none" autoComplete="new-password" /></>}
                {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
                <View style={styles.actions}><Button title={user ? "Zapisz nowe hasło" : forgot ? "Wyślij link" : "Zaloguj się"} onPress={submit} busy={busy} /></View>
                <Button secondary title={user ? "Wyloguj się" : forgot ? "Wróć do logowania" : "Nie pamiętam hasła"} disabled={busy} onPress={() => {
                    setError(""); setNotice("")
                    if (user) void onLogout().catch(err => setError(err.message))
                    else setForgot(!forgot)
                }} />
            </View>
        </ScrollView>
    </KeyboardAvoidingView>
}

const styles = StyleSheet.create({
    page: {flex: 1},
    container: {flexGrow: 1, justifyContent: "center", alignItems: "center", padding: 20},
    brand: {flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 24},
    logo: {width: 40, height: 54, resizeMode: "contain"},
    brandText: {fontSize: 28, color: "#e2e4e9", fontWeight: "700"},
    muted: {color: "#b3bed1", fontWeight: "400"},
    card: {width: "100%", maxWidth: 440, backgroundColor: "#2d3037", borderWidth: 1, borderColor: "#414651", borderRadius: 12, padding: 22},
    title: {fontSize: 24, fontWeight: "600", color: "#e2e4e9", marginBottom: 12},
    description: {fontSize: 14, color: "#9ba6b8", lineHeight: 22},
    actions: {marginTop: 20},
    error: {color: "#edacaa", fontSize: 13, marginTop: 14, lineHeight: 22},
    notice: {color: "#6ee7a0", fontSize: 13, lineHeight: 22}
})
