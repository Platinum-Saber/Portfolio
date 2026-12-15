/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // NOTE: intentionally NOT using `output: 'export'`.
  // Every page here is statically prerendered, but keeping the default
  // output leaves the door open for the Vercel Function the Phase 5
  // contact form needs. See docs/PLAN.md.

  // Raphael moved into The Lab on 2026-12-15; old links keep working.
  // #hash deep links survive: browsers carry the fragment across a redirect.
  async redirects() {
    return [{ source: '/chibi-agent', destination: '/lab/raphael', permanent: true }];
  },
};

export default nextConfig;
