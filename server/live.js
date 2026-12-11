const TOLA_G = 11.6638038;
const OZ_G = 31.1034768;
const GOLD_URL = process.env.GOLD_API_URL || 'https://api.gold-api.com/price/XAU';
const FX_URL = process.env.FX_API_URL || 'https://open.er-api.com/v6/latest/USD';
const state = { xauUsd: null, goldAt: null, usdPkr: null, fxAt: null };

async function getJson(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
async function refreshGold() {
  try {
    const data = await getJson(GOLD_URL);
    const p = Number(data.price);
    if (!(p > 500 && p < 100000)) throw new Error('unexpected price ' + p);
    const updatedAt = data.updatedAt ? new Date(data.updatedAt) : new Date();
    if (Number.isNaN(updatedAt.getTime())) throw new Error('invalid update time');
    state.xauUsd = p; state.goldAt = updatedAt;
  } catch (e) { console.error('Gold price fetch failed:', e.message); }
}
async function refreshFx() {
  try {
    const data = await getJson(FX_URL);
    const r = Number(data.rates?.PKR);
    if (!(r > 50 && r < 1000)) throw new Error('unexpected rate ' + r);
    const updatedAt = data.time_last_update_unix ? new Date(data.time_last_update_unix * 1000) : new Date();
    if (Number.isNaN(updatedAt.getTime())) throw new Error('invalid update time');
    state.usdPkr = r; state.fxAt = updatedAt;
  } catch (e) { console.error('USD/PKR fetch failed:', e.message); }
}
function start() {
  refreshGold(); refreshFx();
  setInterval(refreshGold, 60 * 1000);
  setInterval(refreshFx, 30 * 60 * 1000);
}
function marketRate() {
  if (!state.xauUsd || !state.usdPkr) return null;
  const premium = 1 + (Number(process.env.PREMIUM_PERCENT) || 0) / 100;
  const now = Date.now();
  return {
    k24PerTola: state.xauUsd * state.usdPkr * (TOLA_G / OZ_G) * premium,
    updatedAt: state.goldAt, xauUsd: state.xauUsd, usdPkr: state.usdPkr,
    stale: now - state.goldAt.getTime() > 10 * 60 * 1000 ||
      now - state.fxAt.getTime() > 36 * 60 * 60 * 1000,
  };
}
module.exports = { start, marketRate, TOLA_G };
