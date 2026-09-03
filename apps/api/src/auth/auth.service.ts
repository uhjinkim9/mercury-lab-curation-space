import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { Request, Response } from 'express';
import { DataSource } from 'typeorm';

const COOKIE_NAME = 'mercury_admin_session';
const encoder = new TextEncoder();
const ITERATIONS = 210_000;
const base64url = (value: Uint8Array) => Buffer.from(value).toString('base64url');
const decode64 = (value: string) => new Uint8Array(Buffer.from(value, 'base64url'));

function safeEqual(a: string, b: string) { if (a.length !== b.length) return false; let diff = 0; for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i); return diff === 0; }

@Injectable()
export class AuthService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  private async sign(value: string) { const secret = process.env.SESSION_SECRET; if (!secret || secret.length < 32) throw new Error('SESSION_SECRET must be at least 32 characters.'); return base64url(new Uint8Array(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), encoder.encode(value)))); }
  async hashPassword(password: string) { const salt = crypto.getRandomValues(new Uint8Array(16)); const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']); const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS }, key, 256); return `pbkdf2$${ITERATIONS}$${base64url(salt)}$${base64url(new Uint8Array(bits))}`; }
  async verifyPassword(password: string, encoded: string) { const [kind, rounds, salt, expected] = encoded.split('$'); if (kind !== 'pbkdf2' || !rounds || !salt || !expected) return false; const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']); const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: decode64(salt), iterations: Number(rounds) }, key, 256); return safeEqual(base64url(new Uint8Array(bits)), expected); }
  async hasAdmin() { const [{ count }] = await this.db.query('SELECT COUNT(*)::int AS count FROM admin_users'); return Number(count) > 0; }
  async findAdmin(email: string) { const [admin] = await this.db.query('SELECT id,email,password_hash AS "passwordHash" FROM admin_users WHERE lower(email)=lower($1) AND is_active=true LIMIT 1', [email]); return admin as { id: string; email: string; passwordHash: string } | undefined; }
  async setSession(response: Response, email: string) { const payload = base64url(encoder.encode(JSON.stringify({ email: email.toLowerCase(), exp: Date.now() + 43_200_000 }))); response.cookie(COOKIE_NAME, `${payload}.${await this.sign(payload)}`, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: 43_200_000 }); }
  clearSession(response: Response) { response.clearCookie(COOKIE_NAME, { path: '/' }); }
  async getAdmin(request: Request) { try { const token = request.cookies?.[COOKIE_NAME] as string | undefined; if (!token) return null; const [payload, signature] = token.split('.'); if (!payload || !signature || !safeEqual(await this.sign(payload), signature)) return null; const data = JSON.parse(Buffer.from(payload, 'base64url').toString()) as { email?: string; exp?: number }; if (!data.email || !data.exp || data.exp < Date.now()) return null; const admin = await this.findAdmin(data.email); return admin ? { id: admin.id, email: admin.email } : null; } catch { return null; } }
}

