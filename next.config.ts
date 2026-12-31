import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [{
      source: "/spill/land-for-land/tastaturtest",
      headers: [{ key: "Content-Security-Policy", value: "form-action 'none'" }],
    }];
  },
};

export default nextConfig;
