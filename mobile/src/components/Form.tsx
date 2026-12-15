import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput } from 'react-native'
import type { TextInputProps } from 'react-native'

export function Button({title, label, onPress, disabled = false, secondary = false, busy = false}: {title: string, label?: string, onPress: () => void, disabled?: boolean, secondary?: boolean, busy?: boolean})
{
    return <Pressable accessibilityRole="button" accessibilityLabel={label ?? title} accessibilityState={{disabled: disabled || busy, busy}} disabled={disabled || busy} onPress={onPress} style={({pressed}) => [styles.button, secondary && styles.secondary, (disabled || busy) && styles.disabled, pressed && styles.pressed]}>{busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>{title}</Text>}</Pressable>
}

export function Field({label, ...props}: TextInputProps & {label: string})
{
    return <><Text style={styles.label}>{label}</Text><TextInput accessibilityLabel={label} placeholderTextColor="#8c98ab" selectionColor="#82aaff" style={styles.input} {...props} /></>
}

const styles = StyleSheet.create({
    button: {minHeight: 48, borderRadius: 8, backgroundColor: "#668bd9", padding: 12, justifyContent: "center", alignItems: "center", marginVertical: 5},
    secondary: {backgroundColor: "#363c48"},
    disabled: {opacity: 0.4},
    pressed: {opacity: 0.75},
    buttonText: {color: "#fff", fontSize: 14, fontWeight: "600", textAlign: "center"},
    label: {color: "#bec7d6", fontSize: 13, marginTop: 16, marginBottom: 8},
    input: {color: "#e4e9f2", fontSize: 16, minHeight: 48, padding: 12, backgroundColor: "#25282f", borderColor: "#454c58", borderWidth: 1, borderRadius: 8}
})
