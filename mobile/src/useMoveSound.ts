import { useCallback, useEffect } from 'react'
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio'

const moveSound = require('../assets/sounds/move.mp3')

export function useMoveSound()
{
    const player = useAudioPlayer(moveSound)

    useEffect(() => {
        player.volume = .7
        void setAudioModeAsync({playsInSilentMode: false, interruptionMode: "mixWithOthers", shouldPlayInBackground: false}).catch(() => {})
    }, [player])

    return useCallback(() => {
        void player.seekTo(0).then(() => player.play()).catch(() => {})
    }, [player])
}
