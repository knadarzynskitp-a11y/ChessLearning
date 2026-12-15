import { userRepository } from '../../infrastructure/database/repositories/authRepo.js'
import { passwordHasher } from '../../infrastructure/security/password.js'
import { createUserService } from './authServices.js'
import { AppError } from '../errors/errors.js'

export async function bootstrapAccount(email: string, password: string)
{
    if (!email && !password) return
    if (!email || !password) throw new AppError("Ustaw razem ADMIN_EMAIL i ADMIN_PASSWORD.")
    if (await userRepository.findByEmail(email.trim().toLowerCase())) return
    await createUserService(email, password, userRepository, passwordHasher)
}
