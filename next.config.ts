import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Резервные копии JSON и CSV-выписки могут быть больше 1 МБ.
    serverActions: { bodySizeLimit: "10mb" },
  },
};

export default nextConfig;
