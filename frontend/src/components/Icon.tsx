const paths: Record<string, string> = {
    check: "M20 6 9 17l-5-5",
    hint: "M9 18h6m-5 3h4M8 14a7 7 0 1 1 8 0c-1 1-1 2-1 3H9c0-1 0-2-1-3Z",
    settings: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm-8 4-2-1 1-3 2 .1 1.5-1.6-.1-2 3-1 1 1.8h2.2l1-1.8 3 1-.1 2L18 8.1l2-.1 1 3-1.8 1v2l1.8 1-1 3-2-.1-1.5 1.5.1 2-3 1-1-1.8h-2.2l-1 1.8-3-1 .1-2L5 17.9l-2 .1-1-3 2-1Z",
    logout: "M9 4H5v16h4m5-12 4 4-4 4m-5-4h13",
    next: "m9 5 7 7-7 7",
    previous: "m15 5-7 7 7 7",
    first: "M5 5v14m12-14-8 7 8 7",
    last: "M19 5v14M7 5l8 7-8 7",
    flip: "M5 8a8 8 0 0 1 14 0m0-4v4h-4M19 16a8 8 0 0 1-14 0m0 4v-4h4",
    close: "m6 6 12 12M6 18 18 6",
    search: "M11 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm6 14 5 5",
    back: "M20 12H4m6-6-6 6 6 6",
    eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z",
    arrow: "M4 12h16m-6-6 6 6-6 6",
    book: "M3 4h7l2 2 2-2h7v15h-7l-2 2-2-2H3Zm9 2v15"
}

export default function Icon({name, size = 20}: {name: string, size?: number})
{
    return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name] ?? paths.book} /></svg>
}
