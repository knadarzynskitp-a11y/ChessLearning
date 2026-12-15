import { useCallback, useEffect, useRef } from 'react'

export function useMoveSound()
{
    const context = useRef<AudioContext | null>(null)
    const buffer = useRef<AudioBuffer | null>(null)

    useEffect(() => {
        if (!("AudioContext" in window)) return
        const audio = new AudioContext()
        const controller = new AbortController()
        context.current = audio
        fetch("/sounds/move.mp3", {signal: controller.signal})
            .then(response => {if (!response.ok) throw new Error("Audio unavailable"); return response.arrayBuffer()})
            .then(data => audio.decodeAudioData(data))
            .then(result => {if (!controller.signal.aborted) buffer.current = result})
            .catch(() => {})
        function unlock() {if (audio.state !== "running" && audio.state !== "closed") void audio.resume().catch(() => {})}
        window.addEventListener("pointerdown", unlock)
        window.addEventListener("keydown", unlock)
        return () => {
            controller.abort()
            window.removeEventListener("pointerdown", unlock)
            window.removeEventListener("keydown", unlock)
            context.current = null
            buffer.current = null
            void audio.close().catch(() => {})
        }
    }, [])

    return useCallback(() => {
        const audio = context.current
        const sound = buffer.current
        if (!audio || !sound || audio.state === "closed") return
        function play()
        {
            if (context.current !== audio || audio!.state === "closed") return
            const source = audio!.createBufferSource()
            source.buffer = sound
            source.connect(audio!.destination)
            source.onended = () => source.disconnect()
            source.start()
        }
        if (audio.state !== "running") void audio.resume().then(play).catch(() => {})
        else play()
    }, [])
}
