// GET /api/flags: evaluates the game's feature flags for this deployment's environment
// (Production, Preview or Development) with Vercel Flags, authenticated by the project's OIDC token.
import { createClient } from '@vercel/flags-core';
import { FLAG_DEFAULTS } from '../src/content/flags.js'; // Node ESM needs the extension

const client = createClient();

export async function GET() {
  const flags = Object.entries(FLAG_DEFAULTS).map(([key, defaultValue]) => ({ key, defaultValue }));
  const results = await client.bulkEvaluate<boolean>(flags);
  const values: Record<string, boolean> = {};
  for (const { key, defaultValue } of flags) {
    const r = results[key];
    values[key] = r && 'value' in r && typeof r.value === 'boolean' ? r.value : defaultValue;
  }
  return Response.json(values, { headers: { 'Cache-Control': 'no-store' } });
}
