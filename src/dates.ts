const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => iso(new Date());
export const daysAhead = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
export const pretty = (s: string) => new Date(s + 'T12:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(s.slice(0, 4) === today().slice(0, 4) ? {} : { year: 'numeric' }) });
