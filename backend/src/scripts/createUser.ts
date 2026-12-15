import { config } from '../config.js'
import { connectDatabase, disconnectDatabase } from '../infrastructure/database/db.js'
import { userRepository } from '../infrastructure/database/repositories/authRepo.js'
import { passwordHasher } from '../infrastructure/security/password.js'
import { createUserService } from '../application/use-cases/authServices.js'

try
{
    await connectDatabase(config.mongoUri)
    const user = await createUserService(config.adminEmail, config.adminPassword, userRepository, passwordHasher)
    console.log(`Utworzono konto: ${user.email}`)
}
catch (err)
{
    console.error(err instanceof Error ? err.message : "Nie udało się utworzyć konta.")
    process.exitCode = 1
}
finally
{
    await disconnectDatabase()
}
