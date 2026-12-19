import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { LocationMap } from './components/LocationMap';
import { api, inr, reverseGeocode } from '../services/api';
import { PRIORITY_AREAS } from '../utils/constants';
import { saveGuestOrder } from '../utils/guestOrders';

export function CheckoutPage() {
  const { cart, cartTotal, clearCart, user } = useStore();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: user?.name || '', mobile: user?.mobile || '', address: '', area: '', pincode: '' });
  const [latLng, setLatLng] = useState({ lat: null, lng: null });
  const [error, setError] = useState(''); const [placing, setPlacing] = useState(false);
  const [locMsg, setLocMsg] = useState('');
  // Values WE auto-filled from location — only these (or empty fields) may
  // be overwritten by a later GPS/pin lookup. Anything the customer typed
  // or edited themselves is never overwritten.
  const autoFilledRef = useRef({ address: '', area: '', pincode: '' });
  const geocodeSeqRef = useRef(0);
  const geocodeTimerRef = useRef(null);
  const lastGeocodeAtRef = useRef(0);

  useEffect(() => {
    if (user?.addresses?.length) {
      const a = user.addresses[0];
      setForm((f) => ({ name: a.name || f.name, mobile: a.mobile || f.mobile, address: a.address || '', area: a.area || '', pincode: a.pincode || '' }));
      if (a.lat && a.lng) setLatLng({ lat: a.lat, lng: a.lng });
    }
  }, [user]);

  function applyGeocoded(found) {
    setForm((f) => {
      const next = { ...f };
      for (const k of ['address', 'area', 'pincode']) {
        if (found[k] && (!f[k] || f[k] === autoFilledRef.current[k])) {
          next[k] = found[k];
          autoFilledRef.current[k] = found[k];
        }
      }
      return next;
    });
  }

  // Debounced + throttled (Nominatim fair use ~1 req/sec), stale replies ignored.
  function fetchAddressFor(lat, lng, delay = 0) {
    const seq = ++geocodeSeqRef.current;
    if (geocodeTimerRef.current) clearTimeout(geocodeTimerRef.current);
    const wait = Math.max(delay, 1100 - (Date.now() - lastGeocodeAtRef.current), 0);
    setLocMsg('Fetching address...');
    geocodeTimerRef.current = setTimeout(async () => {
      lastGeocodeAtRef.current = Date.now();
      try {
        const found = await reverseGeocode(lat, lng);
        if (seq !== geocodeSeqRef.current) return;
        applyGeocoded(found);
        if (found.pincode) {
          setLocMsg(`Address filled from location${found.area ? ` — ${found.area}` : ''} ${found.pincode}. Please check your flat/building. Tap map to adjust pin.`);
        } else {
          setLocMsg('Location set, but pincode was not found. Please enter pincode manually.');
        }
      } catch {
        if (seq !== geocodeSeqRef.current) return;
        setLocMsg('Location set. Address could not be fetched — please enter pincode and address manually.');
      }
    }, wait);
  }

  function useCurrentLocation() {
    if (!navigator.geolocation) { setLocMsg('Location is not supported in this browser. Please type your address.'); return; }
    setLocMsg('Asking location permission...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatLng({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        fetchAddressFor(pos.coords.latitude, pos.coords.longitude);
      },
      () => setLocMsg('Location permission denied. Please type your address and area.'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function handlePinMoved(lat, lng) {
    fetchAddressFor(lat, lng, 600);
  }

  async function placeOrder(e) {
    e.preventDefault(); setError(''); setPlacing(true);
    try {
      const d = await api('/api/orders', {
        method: 'POST',
        body: { ...form, lat: latLng.lat, lng: latLng.lng, items: cart.map((i) => ({ productId: i.productId, variantId: i.variantId, quantity: i.quantity })) }
      });
      if (!user) saveGuestOrder(d.order);
      clearCart();
      navigate('/order-success', { state: { order: d.order } });
    } catch (err) { setError(err.message); }
    finally { setPlacing(false); }
  }

  if (!cart.length) return <main className="container center"><h1 className="page-title">Checkout</h1><p className="muted">Your cart is empty.</p><Link className="btn btn-primary" to="/">Continue Shopping</Link></main>;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  return (
    <main className="container narrow">
      <h1 className="page-title">Checkout</h1>
      <p className="muted">No online payment. We will call you to confirm payment &amp; delivery. Same-day delivery in Andheri &amp; nearby.</p>
      <form onSubmit={placeOrder} className="form" autoComplete="off">
        <label>Full Name<input required value={form.name} onChange={set('name')} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} name="pal-name" data-lpignore="true" data-form-type="other" /></label>
        <label>Mobile Number<input required value={form.mobile} onChange={set('mobile')} inputMode="numeric" maxLength="10" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} name="pal-mobile" data-lpignore="true" data-form-type="other" /></label>
        <label>Full Address<textarea required value={form.address} onChange={set('address')} rows="3" placeholder="Flat / building / street / landmark" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
        <label>Area
          <input value={form.area} onChange={set('area')} list="priority-areas" placeholder="e.g. Andheri East" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} />
          <datalist id="priority-areas">{PRIORITY_AREAS.map((a) => <option key={a} value={a} />)}</datalist>
        </label>
        <label>Pincode<input value={form.pincode} onChange={set('pincode')} inputMode="numeric" maxLength="6" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
        <button type="button" className="btn btn-outline" onClick={useCurrentLocation}>Use My Current Location</button>
        {locMsg && <p className="muted">{locMsg}</p>}
        <LocationMap lat={latLng.lat} lng={latLng.lng} setLatLng={(lat, lng) => setLatLng({ lat, lng })} onPinMoved={handlePinMoved} />
        <div className="cart-summary">
          {cart.map((i) => <p key={i.key}>{i.name} ({i.variantLabel}) × {i.quantity} — <span className="notranslate" translate="no">{inr(i.price * i.quantity)}</span></p>)}
          <p>Total: <strong className="notranslate" translate="no">{inr(cartTotal)}</strong> <span className="muted">+ delivery fee (told on call)</span></p>
        </div>
        {error && <p className="alert alert-error">{error}</p>}
        <button className="btn btn-primary btn-lg" disabled={placing}>{placing ? 'Placing order...' : 'Place Order'}</button>
      </form>
    </main>
  );
}
