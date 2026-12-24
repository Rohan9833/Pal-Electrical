import React, { useEffect, useRef } from 'react';
import { Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { Header } from './components/layout/Header';
import { Footer } from './components/layout/Footer';
import { AccountPage } from './pages/AccountPage';
import { BannerPage } from './pages/BannerPage';
import { BillPage } from './pages/BillPage';
import { CartPage } from './pages/CartPage';
import { CategoryPage } from './pages/CategoryPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { OrderSuccessPage } from './pages/OrderSuccessPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { DeleteAccountPage } from './pages/DeleteAccountPage';
import { ProductPage } from './pages/ProductPage';
import { RatingsPage } from './pages/RatingsPage';
import { SearchPage } from './pages/SearchPage';
import AdminPage from './admin/AdminPage';
import { useStore } from './context/StoreContext';

// SPA route changes keep scroll position by default — reset to top on every
// forward navigation (product/category/search/cart/checkout/admin tabs).
// Back/forward (POP) restores the saved position; hash links keep anchors.
function ScrollToTop() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const positions = useRef(new Map());
  const keyRef = useRef(location.key);
  keyRef.current = location.key;

  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => { positions.current.set(keyRef.current, window.scrollY); ticking = false; });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (location.hash) {
      const el = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (el) { el.scrollIntoView(); return; }
    }
    if (navigationType === 'POP' && positions.current.has(location.key)) {
      window.scrollTo(0, positions.current.get(location.key));
      return;
    }
    window.scrollTo(0, 0);
  }, [location.pathname, location.search, location.hash, location.key, navigationType]);

  return null;
}

export default function App() {
  const { toast } = useStore();
  return (
    <div className="app">
      <ScrollToTop />
      <Header />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/category/:slug" element={<CategoryPage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/product/:slug" element={<ProductPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/order-success" element={<OrderSuccessPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/account" element={<AccountPage />} />
        <Route path="/bill/:orderCode" element={<BillPage />} />
        <Route path="/ratings" element={<RatingsPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/delete-account" element={<DeleteAccountPage />} />
        <Route path="/banner/:id" element={<BannerPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/admin/:section" element={<AdminPage />} />
        <Route path="*" element={<main className="container center"><h1 className="page-title">Page Not Found</h1><a className="btn btn-primary" href="/">Go Home</a></main>} />
      </Routes>
      <Footer />
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
