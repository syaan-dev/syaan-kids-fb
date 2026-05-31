/** @type {import('next').NextConfig} */
module.exports = {
  async rewrites() {
    const apiBase = process.env.API_URL || 'http://localhost:4000'
    return [
      { source: '/api/:path*', destination: `${apiBase}/api/:path*` },
      { source: '/uploads/:path*', destination: `${apiBase}/uploads/:path*` },
    ]
  },
}
