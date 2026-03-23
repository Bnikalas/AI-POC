/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@autodb/shared'],
  env: {
    NEXT_PUBLIC_ORCHESTRATOR_URL: process.env.NEXT_PUBLIC_ORCHESTRATOR_URL || 'http://localhost:3001',
  },
}

module.exports = nextConfig
