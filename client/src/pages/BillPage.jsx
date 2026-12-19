import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { api } from '../services/api';
import { BillDocument } from '../components/bill/BillDocument';
import { getGuestOrders } from '../utils/guestOrders';
import { downloadBillPdf } from '../components/bill/downloadBill';

// Customer's own bill. Opens only after admin acknowledges or delivers the
// order (server checks). Guest proves it with orderCode + checkout mobile,
// which we already have in localStorage from guest checkout.
export function BillPage() {
  const { orderCode } = useParams();
  const { state } = useLocation();
  const guest = getGuestOrders().find((o) => o.orderCode === orderCode);
  const [mobile, setMobile] = useState(state?.mobile || guest?.mobile || '');
  const [bill, setBill] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [needMobile, setNeedMobile] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const billRef = useRef(null);
  const download = async () => {
    if (!bill || !billRef.current) return;
    setDownloading(true);
    try { await downloadBillPdf(billRef.current, bill.invoiceNo); }
    catch { setError('Download failed. Try Print Bill instead.'); }
    finally { setDownloading(false); }
  };

  const load = useCallback(async (mobileToUse) => {
    setLoading(true); setError('');
    try {
      const d = await api('/api/orders/bill', {
        method: 'POST',
        body: { orderCode, mobile: mobileToUse || '' }
      });
      setBill(d.bill); setNeedMobile(false);
    } catch (err) {
      setBill(null); setError(err.message);
      setNeedMobile(!mobileToUse);
    } finally { setLoading(false); }
  }, [orderCode]);

  useEffect(() => { load(mobile); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <main className="container">
      <div className="no-print center">
        <h1 className="page-title">Your Bill</h1>
        <p className="muted">Order <strong className="notranslate" translate="no">{orderCode}</strong></p>
        {loading && <p className="muted">Loading bill...</p>}
        {error && <p className="alert alert-error">{error}</p>}
        {needMobile && !bill && (
          <form className="form narrow" onSubmit={(e) => { e.preventDefault(); load(mobile); }}>
            <label>Mobile Number used for this order
              <input required value={mobile} onChange={(e) => setMobile(e.target.value)}
                inputMode="numeric" maxLength="10" autoComplete="off" name="pal-mobile" />
            </label>
            <button className="btn btn-primary">Show My Bill</button>
          </form>
        )}
        {bill && (
          <p>
            <button className="btn btn-primary btn-lg" disabled={downloading} onClick={download}>
              {downloading ? 'Downloading...' : 'Download Bill'}
            </button>{' '}
            <button className="btn btn-outline btn-lg" onClick={() => window.print()}>Print Bill</button>{' '}
            <Link className="btn btn-outline" to="/account">My Orders</Link>
          </p>
        )}
        {bill && <p className="muted">Download saves the bill PDF directly on your phone.</p>}
      </div>
      {bill && <div className="bill-scroll"><div ref={billRef}><BillDocument bill={bill} /></div></div>}
    </main>
  );
}
