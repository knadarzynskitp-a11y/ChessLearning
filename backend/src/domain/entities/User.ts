export interface User {
    id: string;
    email: string;
    passwordHash: string;
    mustChangePassword: boolean;
    passwordVersion: number;
}
