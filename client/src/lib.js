export const PHONE = '923198701617'; // shop WhatsApp, country code first
const localPhone = PHONE.startsWith('92') ? '0' + PHONE.slice(2) : PHONE;
export const PHONE_DISPLAY = localPhone.replace(/^(\d{4})(\d{7})$/, '$1 $2');
export const rs = (x) => 'Rs. ' + Math.round(x).toLocaleString('en-PK');
export const wa = (t) => `https://wa.me/${PHONE}?text=${encodeURIComponent(t)}`;
export const NAMES = { ring: 'Ring', bangle: 'Bangles (pair)', neck: 'Necklace set', ear: 'Earrings', pend: 'Pendant', chain: 'Chain' };
export const MAKING = { ring: 14000, bangle: 9000, neck: 13000, ear: 12000, pend: 12000, chain: 8000 }; // sample per tola
export const DEFW = { ring: 0.6, bangle: 3, neck: 6, ear: 0.8, pend: 0.5, chain: 1.5 };
export const price = (rate, making, karat, w) => {
  const g = w * 1.05 * rate * karat / 24, m = w * making; // 5% wastage
  return { g, m, t: g + m };
};
export async function api(path, opts = {}, key) {
  const isFormData = opts.body instanceof FormData;
  const r = await fetch('/api' + path, {
    ...opts,
    headers: { ...(isFormData ? {} : { 'Content-Type': 'application/json' }), ...(key ? { 'x-admin-key': key } : {}) },
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Something went wrong');
  return d;
}
