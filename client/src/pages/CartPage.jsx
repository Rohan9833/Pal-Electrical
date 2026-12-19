import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Price } from '../components/common/Price';
import { useStore } from '../context/StoreContext';
import { inr } from '../services/api';

export function CartPage() {
  const { cart, cartTotal, setQty, removeFromCart } = useStore();
  const navigate = useNavigate();
  if (!cart.length) return (
    <main className="container center"><h1 className="page-title">Your Cart</h1>
      <p className="muted">Your cart is empty.</p><Link className="btn btn-primary" to="/">Continue Shopping</Link></main>
  );
  return (
    <main className="container">
      <h1 className="page-title">Your Cart</h1>
      {cart.map((i) => (
        <div key={i.key} className="cart-row">
          <img src={i.image || 'https://placehold.co/200x200/png?text=Item'} alt={i.name} />
          <div className="cart-info">
            <strong>{i.name}</strong>
            <span className="notranslate" translate="no">{i.variantLabel}</span>
            <Price price={i.price} mrp={i.mrp} />
          </div>
          <div className="qty-row">
            <button onClick={() => setQty(i.key, i.quantity - 1)} aria-label="Decrease">−</button>
            <strong className="notranslate" translate="no">{i.quantity}</strong>
            <button onClick={() => setQty(i.key, i.quantity + 1)} aria-label="Increase">+</button>
          </div>
          <strong className="notranslate" translate="no">{inr(i.price * i.quantity)}</strong>
          <button className="btn btn-ghost btn-sm" onClick={() => removeFromCart(i.key)}>Remove</button>
        </div>
      ))}
      <div className="cart-summary">
        <p>Total: <strong className="notranslate" translate="no">{inr(cartTotal)}</strong></p>
        <p className="muted">Delivery fee &amp; payment will be decided on our call.</p>
        <button className="btn btn-primary btn-lg" onClick={() => navigate('/checkout')}>Place Order</button>
      </div>
    </main>
  );
}
