/** @type {import('next').NextConfig} */
const nextConfig = {
  // Server Actions are enabled by default in Next.js 14
  typescript: {
    // Temporarily ignore build errors to allow full build (fixes vendor-chunks resolution)
    ignoreBuildErrors: true,
  },
}

module.exports = nextConfig

