// Full client with auth — used by the admin area only (lazy-loaded).
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL, isConfigured } from './config';

export { isConfigured };

// Only the public anon key is used in the browser. All access is governed by RLS
// and validated SECURITY DEFINER functions in the database.
export const supabase = createClient(SUPABASE_URL || 'http://localhost', SUPABASE_ANON_KEY || 'missing-key', {
  auth: { persistSession: true, autoRefreshToken: true },
});
