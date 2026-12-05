import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { PrismaService } from '../prisma/prisma.service'
import { hashPassword, verifyPassword } from './password'

export type GoogleProfile = { email: string; googleId: string; name: string }
export type AuthedUser = { id: string; email: string; role: string }
export type DevUserDto = { email: string; name: string; role: string }

@Injectable()
export class AuthService {
  constructor(private prisma: PrismaService, private jwt: JwtService) {}

  // DEV_LOGIN_ENABLED must NEVER be 'true' in production — it bypasses Google SSO.
  private get devLoginEnabled(): boolean {
    return process.env.DEV_LOGIN_ENABLED === 'true'
  }

  async validateGoogleUser(profile: GoogleProfile) {
    const existing = await this.prisma.user.findUnique({ where: { email: profile.email } })
    if (!existing || !existing.isActive) throw new UnauthorizedException('Not authorized')
    if (existing.googleId === profile.googleId) return existing
    return this.prisma.user.update({
      where: { id: existing.id },
      data: { googleId: profile.googleId },
    })
  }

  issueToken(user: AuthedUser): string {
    return this.jwt.sign({ sub: user.id, email: user.email, role: user.role })
  }

  decodeTokenSubject(token: string): string | null {
    try {
      const payload = this.jwt.verify<{ sub?: string }>(token)
      return typeof payload.sub === 'string' ? payload.sub : null
    } catch {
      return null
    }
  }

  async getCurrentUser(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        role: true,
        lastLoginAt: true,
      },
    })
    if (!user) throw new UnauthorizedException('Account not found')
    return {
      ...user,
      lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    }
  }

  async loginWithPassword(email: string, password: string): Promise<string> {
    const normalized = email.trim().toLowerCase()
    const user = await this.prisma.user.findFirst({
      where: {
        email: { equals: normalized, mode: 'insensitive' },
      },
    })
    if (!user?.isActive || !user.passwordHash) {
      throw new UnauthorizedException('Invalid email or password')
    }
    if (!verifyPassword(password, user.passwordHash)) {
      throw new UnauthorizedException('Invalid email or password')
    }
    return this.issueToken(user)
  }

  setPasswordHash(password: string): string {
    return hashPassword(password)
  }

  async devLogin(email: string): Promise<string> {
    if (!this.devLoginEnabled) throw new ForbiddenException('Dev login disabled')
    const user = await this.prisma.user.findUnique({ where: { email } })
    if (!user || !user.isActive) throw new UnauthorizedException('Unknown demo user')
    return this.issueToken(user)
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } })
    if (!user?.isActive) {
      throw new UnauthorizedException('Account not found')
    }
    if (!user.passwordHash) {
      throw new BadRequestException(
        'Password sign-in is not set up for this account. Use Google sign-in or ask HR to reset your password.',
      )
    }
    if (!verifyPassword(currentPassword, user.passwordHash)) {
      throw new UnauthorizedException('Current password is incorrect')
    }
    if (currentPassword === newPassword) {
      throw new BadRequestException(
        'New password must be different from your current password',
      )
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash: hashPassword(newPassword) },
    })
  }

  async listDevUsers(): Promise<DevUserDto[]> {
    if (!this.devLoginEnabled) return []
    const users = await this.prisma.user.findMany({
      where: { isActive: true },
      select: { id: true, email: true, name: true, role: true },
      orderBy: { role: 'asc' },
    })
    return users.map((u) => ({ email: u.email, name: u.name ?? u.email, role: u.role }))
  }
}
