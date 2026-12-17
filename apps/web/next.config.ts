import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@campusos/contracts', '@campusos/ui'],
  poweredByHeader: false,
};

export default nextConfig;
