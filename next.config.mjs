/** @type {import('next').NextConfig} */
const nextConfig = {
    agentRules: false,
    allowedDevOrigins: ['192.168.0.*'],
    experimental: {
        agentUpgrade: false,
    },
    output: 'standalone',
    outputFileTracingIncludes: {
        '**': ['.nvmrc'],
    },
    serverExternalPackages: ['tsx'],
};

export default nextConfig;
