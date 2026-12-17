import { useEffect, useState } from 'react';
import { isConfigured, rpc } from './rpc';

export type PublicSettings = { contact_email: string | null; organizer_name: string | null };
let cache: PublicSettings | null = null;

export function usePublicSettings(): PublicSettings | null {
  const [s, setS] = useState<PublicSettings | null>(cache);
  useEffect(() => {
    if (cache || !isConfigured) return;
    rpc<PublicSettings>('get_public_settings').then((data) => {
      if (data) { cache = data; setS(cache); }
    }, () => {});
  }, []);
  return s;
}
