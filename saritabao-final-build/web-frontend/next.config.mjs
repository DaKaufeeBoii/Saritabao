/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['sql.js'],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
