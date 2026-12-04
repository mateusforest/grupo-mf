/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingIncludes: {
    '/api/meta-w/foto': ['./lib/central/assets/m3-cs-frontal.webp'],
    '/faro': ['./lib/commercial/views/faro.html'],
    '/trato/**': ['./lib/commercial/views/trato.html', './lib/commercial/trato-core.mjs'],
    '/trato': ['./lib/commercial/views/trato.html'],
  },
  images: {
    unoptimized: true,
  },
  // CabeÃ§alhos de seguranÃ§a em todas as pÃ¡ginas. SÃ³ o prÃ³prio site pode embutir as pÃ¡ginas
  // (o terminal da Central Trading Ã© servido pelo prÃ³prio Grupo MF dentro de um iframe).
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'" },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
        ],
      },
    ]
  },
}

export default nextConfig
