import type { MetadataRoute } from 'next';
import { getPublishedPosts } from '@/app/lib/blog';

const origin = 'https://curation.mercury-lab.uk';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base: MetadataRoute.Sitemap = [
    { url: origin, lastModified: new Date(), changeFrequency: 'monthly', priority: 1 },
    { url: `${origin}/blog`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.8 },
  ];
  try {
    const posts = await getPublishedPosts();
    return [...base, ...posts.map(post => ({
      url: `${origin}/blog/${post.slug}`,
      lastModified: new Date(post.updatedAt),
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    }))];
  } catch {
    return base;
  }
}
