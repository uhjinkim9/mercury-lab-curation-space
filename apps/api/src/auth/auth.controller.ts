import { Body, Controller, Get, Inject, Post, Req, Res } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { Request, Response } from 'express';
import { DataSource } from 'typeorm';
import { AuthService } from './auth.service';

@Controller('admin')
export class AuthController {
  constructor(@Inject(AuthService) private readonly auth: AuthService, @InjectDataSource() private readonly db: DataSource) {}

  @Get('setup/status') async setupStatus() { return { hasAdmin: await this.auth.hasAdmin() }; }
  @Get('me') async me(@Req() request: Request, @Res() response: Response) { const admin = await this.auth.getAdmin(request); return admin ? response.json(admin) : response.status(401).json({ error: 'Unauthorized' }); }

  @Post('setup') async setup(@Body() body: Record<string, string>, @Res() response: Response) {
    if (await this.auth.hasAdmin()) return response.redirect(303, '/admin/login?error=setup-closed');
    const email = String(body.email ?? '').trim().toLowerCase(); const password = String(body.password ?? '');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 12 || password !== String(body.passwordConfirm ?? '')) return response.redirect(303, '/admin/setup?error=invalid');
    await this.db.query('INSERT INTO admin_users (email,password_hash,is_active) VALUES ($1,$2,true)', [email, await this.auth.hashPassword(password)]);
    await this.auth.setSession(response, email); return response.redirect(303, '/admin');
  }

  @Post('login') async login(@Body() body: Record<string, string>, @Res() response: Response) {
    const email = String(body.email ?? '').trim().toLowerCase(); const admin = await this.auth.findAdmin(email);
    if (!admin || !(await this.auth.verifyPassword(String(body.password ?? ''), admin.passwordHash))) return response.redirect(303, '/admin/login?error=invalid');
    await this.db.query('UPDATE admin_users SET last_login_at=now() WHERE id=$1', [admin.id]); await this.auth.setSession(response, admin.email); return response.redirect(303, '/admin');
  }

  @Post('logout') logout(@Res() response: Response) { this.auth.clearSession(response); return response.redirect(303, '/admin/login'); }
}

