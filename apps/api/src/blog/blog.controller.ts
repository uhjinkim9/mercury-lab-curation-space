import { Body, Controller, Get, Inject, NotFoundException, Param, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { Request, Response } from 'express';
import { DataSource } from 'typeorm';
import { AuthService } from '../auth/auth.service';

const fields = `id,slug,title,excerpt,content,status,published_at AS "publishedAt",created_at AS "createdAt",updated_at AS "updatedAt"`;
@Controller()
export class BlogController {
  constructor(@InjectDataSource() private readonly db: DataSource, @Inject(AuthService) private readonly auth: AuthService) {}
  @Get('blog/posts') published() { return this.db.query(`SELECT ${fields} FROM blog_posts WHERE status='published' AND published_at IS NOT NULL ORDER BY published_at DESC`); }
  @Get('blog/posts/:slug') async one(@Param('slug') slug: string) { const [post] = await this.db.query(`SELECT ${fields} FROM blog_posts WHERE slug=$1 AND status='published' LIMIT 1`, [slug]); if (!post) throw new NotFoundException(); return post; }
  @Get('admin/posts') async all(@Req() request: Request) { if (!(await this.auth.getAdmin(request))) throw new UnauthorizedException(); return this.db.query(`SELECT ${fields} FROM blog_posts ORDER BY created_at DESC`); }
  @Post('admin/posts') async create(@Req() request: Request, @Body() body: Record<string,string>, @Res() response: Response) {
    if (!(await this.auth.getAdmin(request))) return response.redirect(303, '/admin/login');
    const title=String(body.title??'').trim(),slug=String(body.slug??'').trim().toLowerCase(),excerpt=String(body.excerpt??'').trim(),content=String(body.content??'').trim(),status=body.status==='published'?'published':'draft';
    if (!title || title.length>160 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || !excerpt || excerpt.length>300 || !content) return response.redirect(303, '/admin/blog/new?error=invalid');
    try { await this.db.query('INSERT INTO blog_posts (slug,title,excerpt,content,status,published_at) VALUES ($1,$2,$3,$4,$5,$6)', [slug,title,excerpt,content,status,status==='published'?new Date():null]); return response.redirect(303, '/admin/blog'); } catch (error) { console.error(error); return response.redirect(303, '/admin/blog/new?error=save'); }
  }
}

