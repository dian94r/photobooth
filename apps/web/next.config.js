/** @type {import('next').NextConfig} */
const path = require("path");

const nextConfig = {
  distDir: process.env.NODE_ENV === "development" ? ".next-dev" : ".next",
  eslint: {
    ignoreDuringBuilds: true,
  },
  // Transpile workspace packages
  transpilePackages: [
    "@photobooth/database",
    "@photobooth/shared",
    "@photobooth/image-processing",
    "@photobooth/template-engine",
    "@photobooth/validation",
  ],

  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/**",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },

  // Suppress noisy build warnings from workspace packages and avoid resolving
  // optional native dependencies that are not used in the browser build.
  webpack: (config) => {
    config.resolve.extensionAlias = {
      ".js": [".ts", ".tsx", ".js", ".jsx"],
    };

    config.resolve.alias = {
      ...(config.resolve.alias || {}),
      lna: path.resolve(__dirname, "lib/printer/shims/lna.js"),
    };

    return config;
  },
};

module.exports = nextConfig;
