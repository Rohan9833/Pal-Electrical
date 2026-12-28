import React from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../common/Logo';
import { SHOP } from '../../services/api';

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer-grid">
        <div>
          <div className="footer-brand"><Logo size={34} /><strong className="notranslate" translate="no">{SHOP.name}</strong></div>
          <p>{SHOP.address}</p>
          <p>{SHOP.hours}</p>
          <p><a href={`https://www.google.com/maps?q=${SHOP.lat},${SHOP.lng}`} target="_blank" rel="noreferrer">Get Directions</a></p>
        </div>
        <div>
          <h4>Call / WhatsApp</h4>
          {SHOP.phones.map((p) => <p key={p}><a href={`tel:+91${p}`} className="notranslate" translate="no">{p}</a>{' · '}<a href={`https://wa.me/91${p}`} target="_blank" rel="noreferrer">WhatsApp</a></p>)}
          <p>Same-day delivery in Andheri &amp; nearby. Payment and delivery fee are decided on call.</p>
        </div>
        <div>
          <h4>Services</h4>
          <p>Motor rewinding, house wiring and repair — just call us for any service.</p>
          <p><a href={`tel:+91${SHOP.phones[0]}`}>Call for Service / Repair</a></p>
        </div>
        <div>
          <h4>Shop</h4>
          <p><Link to="/category/electricals">Electricals</Link></p>
          <p><Link to="/category/plumbing">Plumbing</Link></p>
          <p><Link to="/category/hardware">Hardware</Link></p>
          <p><Link to="/cart">My Cart</Link></p>
          <p><Link to="/account">My Account</Link></p>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} <span className="notranslate" translate="no">{SHOP.name}</span></span>
        <Link to="/ratings" className="rating-link">★ Rate our website</Link>
        <Link to="/privacy">Privacy Policy</Link>
        <Link to="/delete-account">Delete Account</Link>
      </div>
    </footer>
  );
}
