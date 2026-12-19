import React from "react";
import { Link, useLocation } from "react-router-dom";
import { inr, SHOP } from "../services/api";
import { useStore } from "../context/StoreContext";

export function OrderSuccessPage() {
  const { user } = useStore();
  const { state } = useLocation();
  const order = state?.order;
  if (!order)
    return (
      <main className="container center">
        <h1 className="page-title">Order Placed</h1>
        <Link className="btn btn-primary" to="/">
          Continue Shopping
        </Link>
      </main>
    );
  const lines = order.items
    .map(
      (i) =>
        `• ${i.productName} (${i.variantLabel}) x${i.quantity} = ${inr(i.price * i.quantity)}`,
    )
    .join("\n");
  const waText = `New Order ${order.orderCode}\nName: ${order.name}\nMobile: ${order.mobile}\nAddress: ${order.address}, ${order.area} ${order.pincode}\n${lines}\nTotal: ${inr(order.total)}`;
  return (
    <main className="container narrow center">
      <div className="success-icon">✓</div>
      <h1 className="page-title">Order Placed Successfully</h1>
      <p>
        Order ID:{" "}
        <strong className="notranslate" translate="no">
          {order.orderCode}
        </strong>
      </p>
      <p>
        We will call you shortly on{" "}
        <strong className="notranslate" translate="no">
          {order.mobile}
        </strong>{" "}
        to confirm payment and delivery.
      </p>
      {!user && (
        <p className="alert alert-warning">
          You are not logged in. This order is saved only on this phone/browser
          and may be deleted if you clear browser data or change phone.{" "}
          <Link to="/login">Login</Link> to save your orders permanently.
        </p>
      )}
      <p>
        For order status, call us:{" "}
        {SHOP.phones.map((p) => (
          <a
            key={p}
            href={`tel:+91${p}`}
            className="notranslate"
            translate="no"
          >
            {" "}
            {p}
          </a>
        ))}
      </p>
      <div className="cart-summary left">
        {order.items.map((i, idx) => (
          <p key={idx}>
            {i.productName} ({i.variantLabel}) × {i.quantity} —{" "}
            <span className="notranslate" translate="no">
              {inr(i.price * i.quantity)}
            </span>
          </p>
        ))}
        <p>
          Total:{" "}
          <strong className="notranslate" translate="no">
            {inr(order.total)}
          </strong>
        </p>
      </div>
      <a
        className="btn btn-whatsapp btn-lg"
        target="_blank"
        rel="noreferrer"
        href={`https://wa.me/91${SHOP.phones[0]}?text=${encodeURIComponent(waText)}`}
      >
        Send Order on WhatsApp
      </a>
      <p>
        <Link className="btn btn-outline" to="/">
          Continue Shopping
        </Link>
      </p>
    </main>
  );
}
