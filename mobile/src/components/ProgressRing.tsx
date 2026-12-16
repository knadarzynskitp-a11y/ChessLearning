import { StyleSheet, Text, View } from 'react-native'

export default function ProgressRing({percent}: {percent: number})
{
    const right = Math.min(percent, 50) * 3.6
    const left = Math.max(percent - 50, 0) * 3.6
    return <View style={styles.ring} accessibilityLabel={`Ukończono ${percent}%`}>
        <View style={styles.rightHalf}><View style={[styles.leftDisk, {transform: [{rotate: `${right}deg`}]}]} /></View>
        <View style={styles.leftHalf}><View style={[styles.rightDisk, {transform: [{rotate: `${left}deg`}]}]} /></View>
        <View style={styles.center}><Text style={styles.text}>{percent}%</Text></View>
    </View>
}

const size = 34

const styles = StyleSheet.create({
    ring: {width: size, height: size, borderRadius: size / 2, backgroundColor: "#3f444e", overflow: "hidden"},
    rightHalf: {position: "absolute", left: size / 2, width: size / 2, height: size, overflow: "hidden"},
    leftHalf: {position: "absolute", left: 0, width: size / 2, height: size, overflow: "hidden"},
    leftDisk: {position: "absolute", left: -size / 2, width: size / 2, height: size, borderTopLeftRadius: size / 2, borderBottomLeftRadius: size / 2, backgroundColor: "#6ee7a0", transformOrigin: "right center"},
    rightDisk: {position: "absolute", left: size / 2, width: size / 2, height: size, borderTopRightRadius: size / 2, borderBottomRightRadius: size / 2, backgroundColor: "#6ee7a0", transformOrigin: "left center"},
    center: {position: "absolute", top: 4, left: 4, width: size - 8, height: size - 8, borderRadius: (size - 8) / 2, backgroundColor: "#30343c", alignItems: "center", justifyContent: "center"},
    text: {color: "#dce2ed", fontSize: 9, fontWeight: "700"}
})
