import { cookies } from 'next/headers';

export type BlogPostRecord = { id:string;slug:string;title:string;excerpt:string;content:string;status:'draft'|'published';publishedAt:Date|null;createdAt:Date;updatedAt:Date };
const apiBase=process.env.INTERNAL_API_URL??'http://localhost:3001/api';
const normalize=(post:BlogPostRecord)=>({...post,publishedAt:post.publishedAt?new Date(post.publishedAt):null,createdAt:new Date(post.createdAt),updatedAt:new Date(post.updatedAt)});
export async function getPublishedPosts(){const response=await fetch(`${apiBase}/blog/posts`,{cache:'no-store'});if(!response.ok)throw new Error('Blog API unavailable');return((await response.json()) as BlogPostRecord[]).map(normalize)}
export async function getPublishedPost(slug:string){const response=await fetch(`${apiBase}/blog/posts/${encodeURIComponent(slug)}`,{cache:'no-store'});if(response.status===404)return undefined;if(!response.ok)throw new Error('Blog API unavailable');return normalize(await response.json() as BlogPostRecord)}
export async function getAllPosts(){const response=await fetch(`${apiBase}/admin/posts`,{headers:{cookie:(await cookies()).toString()},cache:'no-store'});if(!response.ok)throw new Error('Admin blog API unavailable');return((await response.json()) as BlogPostRecord[]).map(normalize)}
