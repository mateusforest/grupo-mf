/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingIncludes: {
    '/faro': ['./lib/commercial/views/faro.html'],
    '/trato/**': ['./lib/commercial/views/trato.html'],
    '/trato': ['./lib/commercial/views/trato.html'],
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig
