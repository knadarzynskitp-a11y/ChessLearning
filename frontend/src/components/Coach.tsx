import type { Appearance, LessonComment, LessonNode } from '../types'
import Chessboard from './Chessboard'
import type { ReactNode } from 'react'
import { useEffect, useRef } from 'react'

export interface CoachComment {
    id: string;
    node: LessonNode;
    comment: LessonComment;
}

export default function Coach({comments, message, status, active, appearance, children}: {comments: CoachComment[], message: string, status: string, active: boolean, appearance: Appearance, children?: ReactNode})
{
    const speech = useRef<HTMLDivElement>(null)
    const commentKey = comments.map(item => `${item.node.id}-${item.id}`).join("|")
    useEffect(() => {speech.current?.scrollTo({top: 0})}, [commentKey, message])
    return <section className={`coach-panel ${active ? "coach-active" : ""}`} aria-label="Trener szachowy">
        <img className="coach-avatar" src="/assets/coach-avatar.png" alt="Trener szachowy" width={72} height={72} />
        <div className="coach-copy">
            <div className="coach-label"><strong>Twój trener</strong><span>{status}</span></div>
            <div className="coach-speech" aria-live="polite" ref={speech} tabIndex={0} aria-label="Objaśnienia trenera">
                {message && <p className="mobile-coach-prompt">{message}</p>}
                {comments.map(({id, node, comment}) => <article key={`${node.id}-${id}`}>
                    {node.san && <span className="comment-position">Po {node.moveNumber}{node.color === "white" ? "." : "..."} {node.san}</span>}
                    {comment.text.split(/\[Diagram (\d+)\]/g).map((part, partIndex) => partIndex % 2
                        ? comment.diagrams?.[Number(part) - 1] && <div className="inline-diagram" key={partIndex}><Chessboard fen={comment.diagrams[Number(part) - 1].fen} appearance={{...appearance, coordinates: false}} compact /></div>
                        : part.trim() && <p key={partIndex}>{part}</p>)}
                    {comment.translatorNote && <details className="translator-note"><summary>Uwaga do źródła</summary><p>{comment.translatorNote}</p></details>}
                </article>)}
                {message && <p className={`desktop-coach-prompt ${comments.length ? "coach-prompt" : ""}`}>{message}</p>}
                {children}
            </div>
        </div>
    </section>
}
