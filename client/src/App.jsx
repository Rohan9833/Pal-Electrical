import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { Footer, Header } from './components';
import { AccountPage, BannerPage, CartPage, CategoryPage, CheckoutPage, HomePage, LoginPage, OrderSuccessPage, ProductPage, RatingsPage, SearchPage } from './pages';
import AdminPage from './admin';
import { useStore } from './store';

export default function App() {
  const { toast } = useStore();
  return (
    <div className="app">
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
        <Route path="/ratings" element={<RatingsPage />} />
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
