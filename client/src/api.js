const API_BASE = import.meta.env.VITE_API_URL || '';

export function getToken() { return localStorage.getItem('pal-token') || ''; }
export function setToken(t) { t ? localStorage.setItem('pal-token', t) : localStorage.removeItem('pal-token'); }

export async function api(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
      ...(options.headers || {})
    },
    body: options.body && typeof options.body !== 'string' ? JSON.stringify(options.body) : options.body
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export async function uploadImage(file) {
  const form = new FormData();
  form.append('image', file);
  const res = await fetch(`${API_BASE}/api/admin/upload`, {
    method: 'POST',
    headers: getToken() ? { Authorization: `Bearer ${getToken()}` } : {},
    body: form
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Upload failed');
  return data.url.startsWith('http') ? data.url : `${API_BASE}${data.url}`;
}

// Client-side compress before upload: keep the FULL photo (no crop),
// just resize so the longest side is at most maxSide px.
export function compressImage(file, maxSide = 1000) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff'; // white background if photo has transparency
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => (blob
        ? resolve(new File([blob], 'product.jpg', { type: 'image/jpeg' }))
        : reject(new Error('Could not process this photo. Please try another.'))), 'image/jpeg', 0.82);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read this photo. Please try another.')); };
    img.src = url;
  });
}

export const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
export const SHOP = {
  name: 'Pal Electrical Plumbing and Hardware',
  address: "Baul Pal's Chawl, Mahakali Caves Rd, opposite Model Town, MMRDA Colony, Jogeshwari East / Andheri East, Mumbai 400093",
  lat: 19.133737524764538, lng: 72.86980060174882,
  hours: 'Open daily 8:30 AM – 10:00 PM',
  phones: ['9833247309', '8104457588']
};
