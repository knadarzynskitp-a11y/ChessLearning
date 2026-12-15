import type { OpeningCourse } from '../../domain/course.types.js'

export interface CourseRepository {
    list(): OpeningCourse[];
    findById(id: string): OpeningCourse | null;
}
