// Supabase config. Optional js/config.local.js (gitignored) sets window.ISMD_CONFIG = { supabaseUrl, supabaseAnonKey }.
// Missing or invalid → config = null → app stays in localStorage demo mode (pitch path unchanged).

// Returns a clean config, or null. Rejects secret/service_role keys: they must never reach the browser.
export function pickConfig(c) {
  const url = c?.supabaseUrl, key = c?.supabaseAnonKey;
  if (typeof url !== 'string' || typeof key !== 'string' || !/^https:\/\/\S+$/.test(url) || !key) return null;
  if (key.startsWith('sb_secret_') || jwtRole(key) === 'service_role') {
    console.error('ISMD_CONFIG: secret/service_role key detected. Use the anon (publishable) key only. Supabase disabled.');
    return null;
  }
  return { supabaseUrl: url.replace(/\/+$/, ''), supabaseAnonKey: key };
}

function jwtRole(key) {
  try { return JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role; } catch { return null; }
}

try { await import('./config.local.js'); } catch { /* no local config → demo mode */ }
export const config = pickConfig(globalThis.ISMD_CONFIG);
