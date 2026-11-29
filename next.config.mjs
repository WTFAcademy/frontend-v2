/** @type {import('next').NextConfig} */
const nextConfig = {
    async headers() {
        return [{ source: "/api/academy/:path*", headers: [
            { key: "Cache-Control", value: "private, no-store" },
            { key: "Vercel-CDN-Cache-Control", value: "no-store" },
        ] }];
    },
    async rewrites() {
        const base = new URL(process.env.NEXT_PUBLIC_API_URL);
        return [{ source: "/api/academy/:path*", destination: base.href.replace(/\/$/, "") + "/browser/:path*" }];
    },
    webpack: config => {
        config.externals.push('pino-pretty', 'lokijs', 'encoding')
        return config
    },
    images: { remotePatterns: [] }
};

export default nextConfig;
