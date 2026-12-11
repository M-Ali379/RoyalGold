import { useEffect, useRef, useState } from 'react';
import { api, rs, NAMES } from './lib.js';

function ProductAdminRow({ product, onChangeImage, onRemoveImage, onSetStock, onDelete }) {
  const imageInput = useRef(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function perform(action, successMessage) {
    setBusy(true);
    setMessage('');
    try {
      await action();
      setMessage(successMessage);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }
  async function changeImage(event) {
    const file = event.target.files[0];
    if (!file) return;
    await perform(async () => {
      await onChangeImage(product, file);
      imageInput.current.value = '';
    }, 'Image updated');
  }
  return (
    <div className="panel product-admin-row">
      <div className="row product-admin-details">
        <span>
          {product.imageUrl && <img className="admin-product-image" src={product.imageUrl} alt="" />}
          {product.name} ({product.weightTola} tola) · {product.inStock ? 'In stock' : 'Sold out'}
        </span>
        <div className="product-admin-actions">
          <input ref={imageInput} className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" onChange={changeImage} />
          <button className="btn o" type="button" disabled={busy} onClick={() => imageInput.current.click()}>Change image</button>
          {product.imageUrl && <button className="btn o" type="button" disabled={busy} onClick={() => perform(() => onRemoveImage(product), 'Image removed')}>Remove image</button>}
          <button className="btn o" type="button" disabled={busy} onClick={() => perform(() => onSetStock(product, !product.inStock), product.inStock ? 'Marked sold out' : 'Marked in stock')}>
            {product.inStock ? 'Mark sold out' : 'Mark in stock'}
          </button>
          <button className="btn o" type="button" disabled={busy} onClick={() => perform(() => onDelete(product), 'Product deleted')}>Delete product</button>
        </div>
      </div>
      {message && <p className="note" aria-live="polite">{message}</p>}
    </div>
  );
}

export default function Admin({ onBack }) {
  const [key, setKey] = useState('');
  const [ok, setOk] = useState(false);
  const [rate, setRate] = useState('');
  const [list, setList] = useState([]);
  const [prods, setProds] = useState([]);
  const [types, setTypes] = useState(Object.entries(NAMES).map(([value, name]) => ({ value, name })));
  const [typeName, setTypeName] = useState('');
  const [msg, setMsg] = useState('');
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState('');
  const imageInput = useRef(null);
  const [p, setP] = useState({ name: '', category: 'ring', weightTola: 1, karat: 22, makingPerTola: 10000, description: '' });
  const call = (path, opts) => api(path, opts, key);
  useEffect(() => {
    if (!image) { setPreview(''); return; }
    const url = URL.createObjectURL(image);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);
  async function load() {
    try {
      const [enquiries, products, productTypes] = await Promise.all([
        call('/enquiries'), call('/admin/products'), call('/product-types'),
      ]);
      setList(enquiries); setProds(products); setTypes(productTypes); setOk(true); setMsg('');
    }
    catch (e) { setMsg(e.message); }
  }
  async function addType(e) {
    e.preventDefault();
    try {
      const type = await call('/product-types', { method: 'POST', body: JSON.stringify({ name: typeName }) });
      setTypes([...types, type]);
      setP({ ...p, category: type.value });
      setTypeName('');
      setMsg('Product type added');
    } catch (e) { setMsg(e.message); }
  }
  async function delType(type) {
    try {
    await call('/product-types/' + encodeURIComponent(type.value), { method: 'DELETE' });
    const remaining = types.filter((item) => item.value !== type.value);
    setTypes(remaining);
    if (p.category === type.value) setP({ ...p, category: remaining[0]?.value || '' });
    setMsg(type.name + ' deleted');
    } catch (e) { setMsg(e.message); }
  }
  function signOut() {
    setOk(false);
    setKey('');
    setList([]);
    setProds([]);
    setTypes(Object.entries(NAMES).map(([value, name]) => ({ value, name })));
    setMsg('');
  }
  async function saveRate() {
    try { await call('/rate', { method: 'PUT', body: JSON.stringify({ k24PerTola: +rate }) }); setMsg('Rate saved: ' + rs(+rate)); }
    catch (e) { setMsg(e.message); }
  }
  async function auto() {
    try {
      const r = await call('/rate', { method: 'DELETE' });
      setMsg(r.k24PerTola ? 'Automatic market rate is on: ' + rs(r.k24PerTola) : 'Automatic market rate enabled; waiting for a market quote.');
    } catch (e) { setMsg(e.message); }
  }
  async function addProduct(e) {
    e.preventDefault();
    try {
      const body = new FormData();
      Object.entries(p).forEach(([name, value]) => body.append(name, String(value)));
      if (image) body.append('image', image);
      await call('/products', { method: 'POST', body });
      setMsg('Product added'); setImage(null); imageInput.current.value = ''; setProds(await call('/admin/products'));
    }
    catch (e2) { setMsg(e2.message); }
  }
  async function changeProductImage(product, file) {
    const body = new FormData();
    body.append('image', file);
    const updated = await call('/products/' + product._id + '/image', { method: 'PUT', body });
    setProds((current) => current.map((item) => item._id === updated._id ? updated : item));
  }
  async function removeProductImage(product) {
    const updated = await call('/products/' + product._id + '/image', { method: 'DELETE' });
    setProds((current) => current.map((item) => item._id === updated._id ? updated : item));
  }
  async function setProductStock(product, inStock) {
    const updated = await call('/products/' + product._id + '/stock', { method: 'PATCH', body: JSON.stringify({ inStock }) });
    setProds((current) => current.map((item) => item._id === updated._id ? updated : item));
  }
  async function delProduct(product) {
    await call('/products/' + product._id, { method: 'DELETE' });
    setProds((current) => current.filter((item) => item._id !== product._id));
  }
  async function status(id, s) {
    const u = await call('/enquiries/' + id, { method: 'PATCH', body: JSON.stringify({ status: s }) });
    setList(list.map((x) => (x._id === id ? u : x)));
  }
  return (
    <div className="w" style={{ padding: '30px 20px' }}>
      <button className="btn o" onClick={onBack}>Back to shop</button>
      <h2 style={{ marginTop: 20 }}>Shop admin</h2>
      <div className="panel">
        {ok ? (
          <div className="row">
            <span>Signed in</span>
            <button className="btn o" onClick={signOut}>Sign out</button>
          </div>
        ) : (
          <>
            <label>Admin key<input type="password" value={key} onChange={(e) => setKey(e.target.value)} /></label>
            <button className="btn" onClick={load} style={{ marginTop: 12 }}>Sign in</button>
          </>
        )}
        <p className="note" aria-live="polite">{msg}</p>
      </div>
      {ok && <>
        <div className="panel" style={{ marginTop: 16 }}>
          <h3>Today’s 24k gold rate per tola</h3>
          <input type="number" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="for example 500000" />
          <button className="btn g" onClick={saveRate} style={{ marginTop: 12 }}>Save rate</button>
          <button className="btn o" type="button" onClick={auto} style={{ margin: '12px 0 0 10px' }}>Use automatic rate</button>
        </div>
        <form className="panel" style={{ marginTop: 16 }} onSubmit={addType}>
          <h3>Add a product type</h3>
          <label>Type name<input required maxLength={40} value={typeName} onChange={(e) => setTypeName(e.target.value)} placeholder="for example, Anklet" /></label>
          <button className="btn o" type="submit" style={{ marginTop: 12 }}>Add type</button>
        </form>
        <div className="panel" style={{ marginTop: 16 }}>
          <h3>Product types</h3>
          <p className="note">A type can only be deleted when no products use it.</p>
          {types.map((type) => (
            <div className="row" key={type.value}>
              <span>{type.name}</span>
              <button className="btn o" type="button" onClick={() => delType(type)}>Delete</button>
            </div>
          ))}
        </div>
        <form className="panel" style={{ marginTop: 16 }} onSubmit={addProduct}>
          <h3>Add a product</h3>
          <label>Name<input required value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} /></label>
          <label>Type<select value={p.category} onChange={(e) => setP({ ...p, category: e.target.value })}>{types.map((type) => <option key={type.value} value={type.value}>{type.name}</option>)}</select></label>
          <label>Weight (tola)<input type="number" step="0.05" value={p.weightTola} onChange={(e) => setP({ ...p, weightTola: +e.target.value })} /></label>
          <label>Karat<select value={p.karat} onChange={(e) => setP({ ...p, karat: +e.target.value })}>{[18, 21, 22, 24].map((x) => <option key={x}>{x}</option>)}</select></label>
          <label>Making charge per tola<input type="number" value={p.makingPerTola} onChange={(e) => setP({ ...p, makingPerTola: +e.target.value })} /></label>
          <label>Description<input value={p.description} onChange={(e) => setP({ ...p, description: e.target.value })} /></label>
          <label>Design image (optional, JPG/PNG/WebP, max 5 MB)<input ref={imageInput} type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setImage(e.target.files[0] || null)} /></label>
          {preview && <img className="admin-image-preview" src={preview} alt="Selected design preview" />}
          <button className="btn" type="submit" style={{ marginTop: 12 }}>Add product</button>
        </form>
        <div className="panel" style={{ marginTop: 16 }}>
          <h3>Products</h3>
          {!prods.length && <p className="note">No products yet.</p>}
          {prods.map((product) => (
            <ProductAdminRow
              key={product._id}
              product={product}
              onChangeImage={changeProductImage}
              onRemoveImage={removeProductImage}
              onSetStock={setProductStock}
              onDelete={delProduct}
            />
          ))}
        </div>
        <div className="panel" style={{ marginTop: 16 }}>
          <h3>Customer enquiries</h3>
          {!list.length && <p className="note">No enquiries yet.</p>}
          {list.map((x) => (
            <div className="row" key={x._id} style={{ flexWrap: 'wrap' }}>
              <span><b>{x.name}</b> {x.phone} · {x.piece} {x.karat}k {x.weight} tola · {rs(x.estimate)} {x.message && '· ' + x.message}</span>
              <select value={x.status} onChange={(e) => status(x._id, e.target.value)}><option>new</option><option>contacted</option><option>done</option></select>
            </div>
          ))}
        </div>
      </>}
    </div>
  );
}
