// lib/site.ts
// The canonical site origin, with no server-only imports so client components
// (JSON-LD blocks, canonical links) can use it too. Several pages used to
// hardcode "https://jobmeter.com" in their schema and canonical URLs — a
// different domain from the live site — so everything should import this.

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.jobmeter.app').replace(/\/+$/, '');
