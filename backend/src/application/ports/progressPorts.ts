export interface LessonProgress {
    courseId: string;
    lessonId: string;
    completedAt: string;
}

export interface ProgressRepository {
    list(userId: string): Promise<LessonProgress[]>;
    complete(userId: string, courseId: string, lessonId: string): Promise<LessonProgress>;
}
