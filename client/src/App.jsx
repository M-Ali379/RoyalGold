import { useEffect, useState } from 'react';
import { api, rs, wa, price, NAMES, MAKING, DEFW, PHONE, PHONE_DISPLAY } from './lib.js';
import Admin from './Admin.jsx';

function Ticker({ rate, error }) {
  const R = rate.k24PerTola;
  if (!R) return <div className="tick" role="status">{error || 'Today’s gold rate will appear here shortly.'}</div>;
  const t = rate.updatedAt ? new Date(rate.updatedAt).toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' }) : '';
  return (
    <div className="tick" role="status">
      <b>Gold today (PKR per tola)</b>
      <span>24k {rs(R)}</span><span>22k {rs(R * 22 / 24)}</span><span>21k {rs(R * 21 / 24)}</span>
      <span>24k per gram {rs(R / 11.6638)}</span>
      <small>{rate.source === 'shop' ? 'Shop rate' : 'Market rate from international gold and USD to PKR'}, updated {t}. Final price is confirmed in the shop.{rate.stale ? ' (Delayed)' : ''}{error ? ` ${error}` : ''}</small>
    </div>
  );
}

function Designer({ rate }) {
  const [t, setT] = useState('ring');
  const [k, setK] = useState(22);
  const [w, setW] = useState(DEFW.ring);
  const [f, setF] = useState({ name: '', phone: '', engrave: '' });
  const [msg, setMsg] = useState('');
  const p = price(rate, MAKING[t], k, w);
  const pick = (v) => { setT(v); setW(DEFW[v]); };
  const text = `Assalam o Alaikum, I want to reserve: ${NAMES[t]}, ${k}k, about ${w.toFixed(2)} tola. Estimate ${rs(p.t)} at 24k rate ${rs(rate)}.${f.engrave ? ' Engraving: ' + f.engrave + '.' : ''} Name: ${f.name}`;
  async function send(e) {
    e.preventDefault();
    try {
      await api('/enquiries', { method: 'POST', body: JSON.stringify({ name: f.name, phone: f.phone, piece: NAMES[t], karat: k, weight: w, estimate: p.t, message: f.engrave }) });
      setMsg('Saved. Opening WhatsApp so you can send it to us.');
      window.open(wa(text), '_blank', 'noopener');
    } catch (err) { setMsg(err.message); }
  }
  return (
    <section id="design" className="alt"><div className="w split">
      <form onSubmit={send}>
        <h2>Design your piece</h2>
        <p className="lead">Choose the piece, purity and weight and watch the price build up. We confirm the design and lock today’s rate when you pay the advance.</p>
        <label>Piece<select value={t} onChange={(e) => pick(e.target.value)}>{Object.entries(NAMES).map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
        <label>Gold purity<select value={k} onChange={(e) => setK(+e.target.value)}><option value={22}>22 karat</option><option value={21}>21 karat</option><option value={18}>18 karat</option></select></label>
        <label>Weight: {w.toFixed(2)} tola<input type="range" min="0.25" max="12" step="0.05" value={w} onChange={(e) => setW(+e.target.value)} /></label>
        <label>Engraving (optional)<input maxLength={24} value={f.engrave} onChange={(e) => setF({ ...f, engrave: e.target.value })} /></label>
        <label>Your name<input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label>Phone<input type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
        <button className="btn g" type="submit">Reserve on WhatsApp</button>
        <p className="note" aria-live="polite">{msg}</p>
      </form>
      <div className="panel">
        <div className="note">Estimated price</div>
        <div className="pr">{rate ? rs(p.t) : 'Rate not set'}</div>
        <div className="row"><span>Gold, including wastage</span><b>{rs(p.g)}</b></div>
        <div className="row"><span>Making charges</span><b>{rs(p.m)}</b></div>
        <div className="row"><span>Advance to start (50%)</span><b>{rs(p.t / 2)}</b></div>
        <div className="row"><span>Weight in grams</span><b>{(w * 11.664).toFixed(1)} g</b></div>
        <p className="note">Based on today’s 24k rate of {rs(rate)} per tola. Final price is confirmed after the design and stones are agreed.</p>
      </div>
    </div></section>
  );
}

function Gift({ rate }) {
  const [b, setB] = useState(300000);
  const [who, setWho] = useState('my wife');
  const w = rate ? b / (rate * 22 / 24 * 1.05 + 11000) : 0;
  const s = w < 0.5 ? 'a pair of studs or a small pendant' : w < 1.2 ? 'a ring, a light chain or a pendant set' : w < 3 ? 'a bangle pair or a light earring and pendant set' : w < 7 ? 'a full light set or a heavy bangle pair' : 'a bridal necklace set';
  return (
    <section id="gift"><div className="w split">
      <div><h2>Gift finder</h2><p className="lead">Tell us who it is for and your budget. We show what that budget can make.</p></div>
      <div className="panel">
        <label>Who is it for?<select value={who} onChange={(e) => setWho(e.target.value)}>{['my wife', 'my mother', 'my sister', 'my daughter', 'a friend'].map((x) => <option key={x}>{x}</option>)}</select></label>
        <label>Budget<select value={b} onChange={(e) => setB(+e.target.value)}>{[60000, 150000, 300000, 600000, 1200000].map((x) => <option key={x} value={x}>Up to {x.toLocaleString('en-PK')}</option>)}</select></label>
        <p className="big">{rate ? `Up to ${rs(b)} makes about ${w.toFixed(1)} tola of 22k gold: ${s}.` : 'Gold rate not set yet.'}</p>
        <a className="btn" target="_blank" rel="noopener noreferrer" href={wa(`Assalam o Alaikum, I am looking for a gift for ${who}. Budget up to ${rs(b)}. Please suggest designs.`)}>Ask for designs</a>
      </div>
    </div></section>
  );
}

function ProductGrid({ products, rate }) {
  return (
    <div className="grid">
      {products.map((p) => {
        const x = price(rate, p.makingPerTola, p.karat, p.weightTola);
        return (
          <article className="tile" key={p._id}>
            {p.imageUrl && <img className="product-image" src={p.imageUrl} alt={p.name} loading="lazy" />}
            <h3>{p.name}</h3><p>{p.description}</p>
            <p className="note">{p.karat}k · {p.weightTola} tola ({(p.weightTola * 11.664).toFixed(1)} g)</p>
            <b>{rate ? 'About ' + rs(x.t) : 'Ask for price'}</b>
          </article>
        );
      })}
      {!products.length && <p className="note">New pieces are being added. Ask us on WhatsApp.</p>}
    </div>
  );
}

export default function App() {
  const [rate, setRate] = useState({ k24PerTola: 0, updatedAt: null });
  const [rateError, setRateError] = useState('');
  const [products, setProducts] = useState([]);
  const [err, setErr] = useState('');
  const [view, setView] = useState(location.hash === '#admin' ? 'admin' : location.hash === '#collection' ? 'collection' : 'shop');
  useEffect(() => {
    const h = () => setView(location.hash === '#admin' ? 'admin' : location.hash === '#collection' ? 'collection' : 'shop');
    window.addEventListener('hashchange', h);
    return () => window.removeEventListener('hashchange', h);
  }, []);
  useEffect(() => {
    if (view === 'collection') window.scrollTo(0, 0);
  }, [view]);
  useEffect(() => {
    let on = true;
    const load = () => api('/rate')
      .then((r) => { if (on) { setRate(r); setRateError(''); } })
      .catch(() => { if (on) setRateError('Could not refresh the gold rate. Please try again later.'); });
    load();
    const id = setInterval(() => { if (!document.hidden) load(); }, 60000);
    return () => { on = false; clearInterval(id); };
  }, []);
  useEffect(() => {
    let on = true;
    api('/products')
      .then((p) => { if (on) { setProducts(p); setErr(''); } })
      .catch(() => { if (on) setErr('Could not load products. Please refresh.'); });
    return () => { on = false; };
  }, [view]);
  const R = rate.k24PerTola;
  if (view === 'admin') return <Admin onBack={() => { location.hash = ''; }} />;
  return (
    <>
      <div className="top">Gold rate locked when you pay the advance | Weighed in front of you | WhatsApp <a href={wa('Assalam o Alaikum, I want to ask about jewellery.')}>{PHONE_DISPLAY}</a></div>
      <Ticker rate={rate} error={rateError} />
      <header className="nav"><div className="w">
        <a className="logo" href="#">Royal Gold<small>By Amjad Jewellers</small></a>
        <nav><a href="#collection">Collection</a><a href="#design">Design a piece</a><a href="#gift">Gift finder</a></nav>
      </div></header>
      <main>
        {view === 'collection' ? (
          <section id="collection"><div className="w">
            <a className="back-link" href="#">← Back to home</a>
            <h1>Our collection</h1>
            <p className="lead">Prices follow today’s gold rate{rate.updatedAt ? ` (updated ${new Date(rate.updatedAt).toLocaleDateString('en-GB')})` : ''}.</p>
            {err && <p className="note">{err}</p>}
            <ProductGrid products={products} rate={R} />
          </div></section>
        ) : (
          <>
            <section className="hero"><div className="w"><div>
              <h1>Gold that is made for you, not picked off a shelf</h1>
              <p>Every piece is designed with you, cast in our own workshop, and weighed in front of you. See an honest price before you commit.</p>
              <a className="btn g" href="#design">Design your piece</a>
              <div className="trust"><span>Open weighing</span><span>Rate lock on advance</span><span>Written receipt for every job</span></div>
            </div></div></section>
            <section><div className="w">
              <h2>Our collection</h2>
              <p className="lead">Prices follow today’s gold rate{rate.updatedAt ? ` (updated ${new Date(rate.updatedAt).toLocaleDateString('en-GB')})` : ''}.</p>
              {err && <p className="note">{err}</p>}
              <ProductGrid products={products} rate={R} />
              <a className="btn collection-link" href="#collection">Browse collection</a>
            </div></section>
            <Designer rate={R} />
            <Gift rate={R} />
          </>
        )}
      </main>
      <footer><div className="w">
        <b>Royal Gold</b> By Amjad Jewellers
        <p>Address: Sarafa Bazar street, in front of the MusaPak Darbar</p>
        <p>Opening hours: Saturday–Thursday, 10:00 am–7:00 pm. Friday off.</p>
        <p>Phone: <a href={`tel:+${PHONE}`}>{PHONE_DISPLAY}</a> · <a href={wa('Assalam o Alaikum, I want to ask about jewellery.')}>WhatsApp us</a></p>
      </div></footer>
      <a className="fl" target="_blank" rel="noopener noreferrer" href={wa('Assalam o Alaikum, I want to ask about jewellery.')}>WhatsApp us</a>
    </>
  );
}
