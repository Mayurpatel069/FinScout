/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    domains: ["www.bseindia.com", "www.nseindia.com"],
  },
  async rewrites() {
    const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
    return [
      {
        source: "/api/v1/:path*",
        destination: `${apiBase}/api/v1/:path*`,
      },
    ];
  },
};

module.exports = nextConfig;
