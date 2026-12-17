// Lightweight public client: only calls validated database functions (no auth, no realtime),
// keeping the public survey bundle small on slow mobile connections.
import { PostgrestClient } from '@supabase/postgrest-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL, isConfigured } from './config';

export { isConfigured };

const client = new PostgrestClient(`${SUPABASE_URL || 'http://localhost'}/rest/v1`, {
  headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
});

export async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await client.rpc(fn, args);
  if (error) throw error;
  return data as T;
}

/** Retries on network failure only, never on validation errors. Submissions are idempotent server-side. */
export async function rpcWithRetry<T>(fn: string, args: Record<string, unknown>, attempts = 3): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await rpc<T>(fn, args);
    } catch (e: unknown) {
      lastErr = e;
      const err = e as { code?: string; message?: string };
      const msg = err?.message ?? '';
      const transient = !err?.code || /Failed to fetch|NetworkError|network|timeout/i.test(msg) || ['502', '503', '504'].includes(err.code ?? '');
      if (!transient) break;
      await new Promise((r) => setTimeout(r, 800 * (i + 1)));
    }
  }
  throw lastErr;
}
