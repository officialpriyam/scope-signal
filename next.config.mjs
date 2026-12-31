export default {
  devIndicators: false,
  agentRules: false,
  // Allow bounded parsing and the provider request to finish before the proxy closes.
  experimental: { proxyTimeout: 130000, agentUpgrade: false },
  async rewrites() {
    if (process.env.VERCEL === "1") return [];
    return [
      {
        source: "/api/:path*",
        destination:
          (process.env.API_INTERNAL || "http://127.0.0.1:8000") + "/:path*",
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Permissions-Policy",
            value:
              "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
          },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
  },
};
