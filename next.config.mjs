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
  // Cabeçalhos de segurança em todas as páginas. Só o próprio site pode embutir as páginas
  // (o terminal da Central Trading é servido pelo próprio Grupo MF dentro de um iframe).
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
