/** @type {import('next').NextConfig} */
const nextConfig = {
  webpack: (config, { isServer }) => {
    if (isServer) {
      // Node's built-in SQLite driver must be loaded at runtime, not bundled.
      const existing = Array.isArray(config.externals) ? config.externals : [config.externals].filter(Boolean);
      config.externals = [...existing, { "node:sqlite": "commonjs node:sqlite" }];
    }
    return config;
  },
};

module.exports = nextConfig;
