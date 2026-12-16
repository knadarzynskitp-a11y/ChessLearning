export type Color = "white" | "black"

export interface LessonProgress {
    courseId: string;
    lessonId: string;
    completedAt: string;
}

export interface User {
    email: string;
    mustChangePassword: boolean;
}

export interface Appearance {
    board: "slate" | "blue" | "wood" | "forest";
    pieces: "neo" | "alpha" | "wood";
    coordinates: boolean;
    highlight: boolean;
    flipped: boolean;
}

export interface CourseSummary {
    id: string;
    title: string;
    language: string;
    trainingSide: Color;
    chapterCount: number;
    lessonCount: number;
}

export interface LessonSummary {
    id: string;
    order: number;
    title: string;
    moveCount: number;
}

export interface ChapterSummary {
    id: string;
    title: string;
    kind: "introduction" | "quickstart" | "theory" | "modelGames";
    lessons: LessonSummary[];
}

export interface Subcourse {
    id: string;
    title: string;
    chapterIds: string[];
}

export interface CourseDetails extends CourseSummary {
    subcourses?: Subcourse[];
    chapters: ChapterSummary[];
}

export interface LessonNode {
    id: string;
    parentId?: string;
    ply: number;
    moveNumber?: number;
    color?: Color;
    san?: string;
    next: string[];
    commentIds: string[];
    glyphs?: string;
    nags?: number[];
}

export interface LessonComment {
    text: string;
    diagrams?: {id: string, fen: string}[];
    translatorNote?: string;
}

export interface LessonDetails extends LessonSummary {
    courseId: string;
    courseTitle: string;
    chapterId: string;
    chapterTitle: string;
    trainingSide: Color;
    initialFen: string;
    startNodeId: string;
    mainline: string[];
    nodes: Record<string, LessonNode>;
    comments: Record<string, LessonComment>;
}

export type Page =
    | {name: "courses"}
    | {name: "course", courseId: string}
    | {name: "lesson", courseId: string, lessonId: string}

export function courseLink(courseId: string)
{
    return `#/courses/${encodeURIComponent(courseId)}`
}

export function lessonLink(courseId: string, lessonId: string)
{
    return `${courseLink(courseId)}/lessons/${encodeURIComponent(lessonId)}`
}
