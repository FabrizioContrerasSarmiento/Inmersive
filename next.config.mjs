const debugUnlockLevels = process.env.NEXT_PUBLIC_DEBUG_UNLOCK_LEVELS?.trim();

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    // Keep every level available for the academic presentation build.
    // An explicit false restores the regular sequential progression.
    NEXT_PUBLIC_DEBUG_UNLOCK_LEVELS:
      debugUnlockLevels === "false" ? "false" : "true",
  },
};

export default nextConfig;
