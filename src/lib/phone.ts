// Client-side mirror of the database normalization (the database is authoritative).
export function normalizePhone(input: string): string | null | 'invalid' {
  if (!input || !input.trim()) return null;
  let ph = input.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
  ph = ph.replace(/[\s\-().]/g, '');
  if (ph.startsWith('00')) ph = '+' + ph.slice(2);
  if (/^09\d{8}$/.test(ph)) ph = '+963' + ph.slice(1);
  else if (/^9\d{8}$/.test(ph)) ph = '+963' + ph;
  else if (/^9630?9\d{8}$/.test(ph)) ph = '+' + ph;
  ph = ph.replace(/^\+9630/, '+963');
  if (!/^\+[1-9]\d{7,14}$/.test(ph)) return 'invalid';
  if (ph.startsWith('+963') && !/^\+9639\d{8}$/.test(ph)) return 'invalid';
  return ph;
}

export function isValidEmail(e: string): boolean {
  return /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(e.trim()) && e.trim().length <= 254;
}
