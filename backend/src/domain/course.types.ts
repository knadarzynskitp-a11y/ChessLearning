export type Color = 'white' | 'black';

export interface CourseComment {
  /** Polskie objaśnienie autora, w tym opisane przez niego plany. */
  text: string;
  /** Oryginalny komentarz angielski; tylko do porównania/redakcji. */
  sourceText: string;
  /** W tekście odpowiada im znacznik [Diagram 1], [Diagram 2] itd. */
  diagrams?: Array<{ id: string; fen: string }>;
  /** Uwaga tłumacza, oddzielona od komentarza autora. */
  translatorNote?: string;
}

export interface CourseNode {
  /** Identyfikator lokalny w obrębie jednej lekcji. */
  id: string;
  parentId?: string;
  /** Liczba półruchów od pozycji początkowej; korzeń ma ply = 0. */
  ply: number;
  /** Korzeń nie zawiera pól moveNumber, color ani san. */
  moveNumber?: number;
  color?: Color;
  /** Standardowy zapis SAN, np. e4, Nf3, O-O, exf1=Q+. */
  san?: string;
  /** Kolejne węzły; pusta tablica oznacza koniec tej linii. */
  next: string[];
  /** Odwołania do wspólnego słownika course.comments. */
  commentIds: string[];
  /** Numeryczne oznaczenia oceny z PGN. */
  nags?: number[];
  /** Ewentualne oznaczenia !, ?, !?, ?!, !! lub ??. */
  glyphs?: string;
}

export interface CourseLesson {
  id: string;
  order: number;
  title: string;
  sourceTitle: string;
  sourceRecordIndex: number;
  /** W tym eksporcie White i Black są nazwami sekcji, nie graczami. */
  sourceHeaders: Record<string, string>;
  trainingSide: Color;
  initialFen: string;
  startNodeId: string;
  result: '*' | '1-0' | '0-1' | '1/2-1/2';
  moveCount: number;
  /** Kolejność węzłów głównej linii; bez korzenia. */
  mainline: string[];
  nodes: Record<string, CourseNode>;
}

export interface CourseChapter {
  id: string;
  order: number;
  title: string;
  sourceTitle: string;
  kind: 'introduction' | 'quickstart' | 'theory' | 'modelGames';
  lessons: CourseLesson[];
}

/** Opcjonalna grupa sekcji w kursie złożonym z kilku podkursów. */
export interface Subcourse {
  id: string;
  title: string;
  chapterIds: string[];
}

export interface OpeningCourse {
  schemaVersion: '1.0.0';
  id: string;
  title: string;
  sourceTitle: string;
  language: 'pl';
  sourceLanguage: 'en' | 'pl';
  trainingSide: Color;
  notation: 'SAN';
  source: { fileName: string; format: 'PGN'; sha256: string };
  translation: {
    status: 'complete';
    textFields: string[];
    sourcePreserved: boolean;
  };
  stats: {
    chapters: number;
    lessons: number;
    /** Wystąpienia półruchów, również powtórzonych w innych lekcjach. */
    moveOccurrences: number;
    commentOccurrences: number;
    uniqueComments: number;
    translatedComments: number;
    explicitPgnRavBranches: number;
  };
  subcourses?: Subcourse[];
  chapters: CourseChapter[];
  comments: Record<string, CourseComment>;
}
