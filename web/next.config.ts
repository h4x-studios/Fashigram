import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_SNAP_ENABLED: process.env.VERCEL_ENV === 'production' || (!process.env.VERCEL && process.env.FASHIGRAM_SNAP_LAB === '1') ? '1' : '0' },
  images: {
    deviceSizes: [360, 480, 540, 640, 720, 960, 1080, 1440, 1920, 2560],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
      },
    ],
  },
};

export default nextConfig;
