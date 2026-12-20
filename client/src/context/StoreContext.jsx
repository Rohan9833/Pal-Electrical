import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { api, setToken } from "../services/api";

const StoreCtx = createContext(null);
export const useStore = () => useContext(StoreCtx);

function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

export function StoreProvider({ children }) {
  const [cart, setCart] = useState(() => load("pal-cart", [])); // saved across visits
  const [user, setUser] = useState(() => load("pal-user", null));
  const [impersonating, setImpersonating] = useState(() =>
    load("pal-impersonating", null),
  );
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [toast, setToast] = useState("");

  useEffect(() => {
    localStorage.setItem("pal-cart", JSON.stringify(cart));
  }, [cart]);
  useEffect(() => {
    localStorage.setItem("pal-user", JSON.stringify(user));
  }, [user]);
  useEffect(() => {
    localStorage.setItem("pal-impersonating", JSON.stringify(impersonating));
  }, [impersonating]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2600);
  };
  // Categories + brands: fetched once here, shared by every file through context.
  function refreshCatalog() {
    api("/api/categories")
      .then((d) => setCategories(d.categories))
      .catch(() => {});
    api("/api/brands")
      .then((d) => setBrands(d.brands))
      .catch(() => {});
  }
  useEffect(() => {
    refreshCatalog();
  }, []);

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
  const cartTotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);

  function addToCart(card, quantity = 1) {
    const key = `${card.productId}:${card.variant._id}`;
    setCart((prev) => {
      const found = prev.find((i) => i.key === key);
      if (found)
        return prev.map((i) =>
          i.key === key ? { ...i, quantity: i.quantity + quantity } : i,
        );
      return [
        ...prev,
        {
          key,
          productId: card.productId,
          slug: card.slug,
          name: card.name,
          brand: card.brand,
          variantId: card.variant._id,
          variantLabel: card.variant.label,
          attributes: card.variant.attributes || [],
          price: card.variant.price,
          mrp: card.variant.mrp ?? null,
          image: card.image,
          quantity,
        },
      ];
    });
    showToast("Added to cart");
  }
  const setQty = (key, quantity) =>
    setCart((prev) =>
      quantity <= 0
        ? prev.filter((i) => i.key !== key)
        : prev.map((i) => (i.key === key ? { ...i, quantity } : i)),
    ); // no maximum quantity
  const removeFromCart = (key) =>
    setCart((prev) => prev.filter((i) => i.key !== key));
  const clearCart = () => setCart([]);

  function login(token, userData) {
    setToken(token);
    setUser(userData);
  }
  function logout() {
    setToken("");
    setUser(null);
    setImpersonating(null);
    localStorage.removeItem("pal-admin-token");
    localStorage.removeItem("pal-admin-user");
  }
  async function refreshUser() {
    try {
      const d = await api("/api/auth/me");
      setUser(d.user);
      return d.user;
    } catch {
      return null;
    }
  }
  // Admin "Login as customer": stash admin session, switch to customer token.
  function startImpersonation(token, customer) {
    localStorage.setItem(
      "pal-admin-token",
      localStorage.getItem("pal-token") || "",
    );
    localStorage.setItem("pal-admin-user", JSON.stringify(user));
    setToken(token);
    setUser(customer);
    setImpersonating(customer);
  }
  function stopImpersonation() {
    const adminToken = localStorage.getItem("pal-admin-token");
    const adminUser = load("pal-admin-user", null);
    if (adminToken) setToken(adminToken);
    setUser(adminUser);
    setImpersonating(null);
    localStorage.removeItem("pal-admin-token");
    localStorage.removeItem("pal-admin-user");
  }

  const value = useMemo(
    () => ({
      cart,
      cartCount,
      cartTotal,
      addToCart,
      setQty,
      removeFromCart,
      clearCart,
      user,
      setUser,
      login,
      logout,
      refreshUser,
      impersonating,
      startImpersonation,
      stopImpersonation,
      toast,
      showToast,
      categories,
      brands,
      refreshCatalog,
    }),
    [cart, user, impersonating, toast],
  );
  
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}
