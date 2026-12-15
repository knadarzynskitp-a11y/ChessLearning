import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { OpeningCourse } from '../../domain/course.types.js'
import type { CourseRepository } from '../../application/ports/coursePorts.js'

export async function loadCourseRepository(directory: string): Promise<CourseRepository>
{
    const files = (await readdir(directory)).filter(file => file.endsWith(".json")).sort()
    const courses = new Map<string, OpeningCourse>()

    for (const file of files)
    {
        const course = JSON.parse(await readFile(join(directory, file), "utf8")) as OpeningCourse
        if (course.schemaVersion !== "1.0.0" || !course.id || !Array.isArray(course.chapters) || !course.comments || courses.has(course.id)) throw new Error(`Nieprawidłowy plik kursu: ${file}`)
        courses.set(course.id, course)
    }

    return {
        list: () => [...courses.values()],
        findById: id => courses.get(id) ?? null
    }
}
