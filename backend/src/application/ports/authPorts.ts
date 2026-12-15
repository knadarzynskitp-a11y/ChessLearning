import type { User } from '../../domain/entities/User.js'

export interface UserRepository {
    findByEmail(email: string): Promise<User | null>;
    findById(id: string): Promise<User | null>;
    create(email: string, passwordHash: string): Promise<User>;
    changePassword(id: string, version: number, passwordHash: string): Promise<User | null>;
    issueReset(id: string, version: number, tokenHash: string, expiresAt: Date): Promise<boolean>;
    findByResetToken(tokenHash: string): Promise<User | null>;
    resetPassword(tokenHash: string, passwordHash: string): Promise<User | null>;
    removeReset(tokenHash: string): Promise<void>;
}

export interface RefreshTokenRecord {
    userId: string;
    tokenHash: string;
    familyId: string;
    passwordVersion: number;
    expiresAt: Date;
    usedAt?: Date;
}

export interface RefreshTokenRepository {
    create(record: RefreshTokenRecord): Promise<void>;
    consume(tokenHash: string): Promise<RefreshTokenRecord | null>;
    findByHash(tokenHash: string): Promise<RefreshTokenRecord | null>;
    removeFamily(familyId: string): Promise<void>;
    removeForUser(userId: string): Promise<void>;
}

export interface AuthTokens {
    accessToken: string;
    refreshToken: string;
    tokenHash: string;
    familyId: string;
    passwordVersion: number;
    expiresAt: Date;
}

export interface TokenGenerator {
    generateTokens(user: User, familyId?: string): AuthTokens;
}

export interface TokenRevocations {
    revoke(familyId: string): Promise<void>;
    revoked(familyId: string): Promise<boolean>;
}

export interface PasswordHasher {
    hash(password: string): Promise<string>;
    compare(password: string, hash: string): Promise<boolean>;
}

export interface MailSender {
    sendResetMail(email: string, resetLink: string): Promise<void>;
    configured(): boolean;
}
