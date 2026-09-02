'use server';
import { revalidatePath } from 'next/cache';
import { getDb } from '@/db';
import { seoSettings } from '@/db/schema';
import { requireChatGPTUser } from '@/app/chatgpt-auth';

async function requireAdmin() {
  const user = await requireChatGPTUser('/admin');
  const allowed = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!allowed || user.email.toLowerCase() !== allowed) throw new Error('관리자 권한이 없습니다.');
}

export async function saveSeoSettings(formData: FormData) {
  await requireAdmin();
  const value = (name: string, max: number) => String(formData.get(name) ?? '').trim().slice(0, max);
  const siteTitle = value('siteTitle', 120); const description = value('description', 320); const keywords = value('keywords', 500);
  const canonicalUrl = value('canonicalUrl', 300); const ogTitle = value('ogTitle', 120); const ogDescription = value('ogDescription', 320);
  if (!siteTitle || !description || !canonicalUrl || !ogTitle || !ogDescription) throw new Error('필수 항목을 모두 입력해 주세요.');
  const parsedUrl = new URL(canonicalUrl); if (parsedUrl.protocol !== 'https:') throw new Error('Canonical URL은 https 주소여야 합니다.');
  const db = getDb(); const row = { id: 1, siteTitle, description, keywords, canonicalUrl: parsedUrl.toString(), ogTitle, ogDescription, updatedAt: new Date() };
  await db.insert(seoSettings).values(row).onConflictDoUpdate({ target: seoSettings.id, set: row });
  revalidatePath('/', 'layout'); revalidatePath('/admin');
}
