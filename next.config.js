/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  experimental: {
    instrumentationHook: true,
  },
  webpack: (config) => {
    // Fix for leaflet SSR issues
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
    };
    return config;
  },
  // Transpile leaflet and react-leaflet for Next.js
  transpilePackages: ['leaflet', 'react-leaflet'],
};

module.exports = nextConfig;
