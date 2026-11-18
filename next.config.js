/** @type {import('next').NextConfig} */

// GitHub Pages serves the site from /<repo-name>/, so production builds for
// Pages set BASE_PATH=/spendthrift. Local dev runs at the root.
const basePath = process.env.BASE_PATH || "";

const nextConfig = {
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
};

module.exports = nextConfig;
