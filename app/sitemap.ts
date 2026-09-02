import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: 'https://curation.mercury-lab.uk', lastModified: new Date(), changeFrequency: 'monthly', priority: 1 }];
}

