import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

const apiBase = process.env.INTERNAL_API_URL ?? 'http://localhost:3001/api';
async function cookieHeader() { return (await cookies()).toString(); }

export async function getAdmin() {
  try { const response = await fetch(`${apiBase}/admin/me`, { headers: { cookie: await cookieHeader() }, cache: 'no-store' }); return response.ok ? await response.json() as { id:string;email:string } : null; } catch { return null; }
}
export async function hasAdminAccount() {
  const response = await fetch(`${apiBase}/admin/setup/status`, { cache: 'no-store' });
  if (!response.ok) throw new Error('Admin setup status unavailable');
  return (await response.json() as {hasAdmin:boolean}).hasAdmin;
}
export async function requireAdmin() { const admin=await getAdmin(); if(!admin)redirect('/admin/login'); return admin; }
