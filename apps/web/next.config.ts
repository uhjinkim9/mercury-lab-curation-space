import type { NextConfig } from 'next';

const apiOrigin = process.env.INTERNAL_API_URL?.replace(/\/api\/?$/, '') ?? 'http://localhost:3001';
const nextConfig: NextConfig = {
  output: 'standalone',
  async rewrites() { return [{ source: '/api/admin/:path*', destination: `${apiOrigin}/api/admin/:path*` }]; },
};
export default nextConfig;
