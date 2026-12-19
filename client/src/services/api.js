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

// Banner video: upload DIRECTLY from the browser to Cloudinary with a
// server-signed request, so big videos never hit Vercel's body-size limit.
export async function uploadBannerVideo(file, onProgress) {
  const sig = await api('/api/admin/upload-signature', { method: 'POST' });
  if (!sig.configured) {
    throw new Error('Cloudinary not set up yet — paste a video URL instead, or add the Cloudinary keys in Vercel first.');
  }
  const form = new FormData();
  form.append('file', file);
  form.append('api_key', sig.apiKey);
  form.append('timestamp', sig.timestamp);
  form.append('signature', sig.signature);
  form.append('folder', sig.folder);
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${sig.cloudName}/video/upload`);
    if (xhr.upload && onProgress) {
      xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100)); };
    }
    xhr.onload = () => {
      let data = {};
      try { data = JSON.parse(xhr.responseText); } catch { /* keep {} */ }
      if (xhr.status >= 200 && xhr.status < 300 && data.secure_url) resolve(data.secure_url);
      else reject(new Error('Cloudinary video upload failed — its free limit may be reached. Paste a video URL instead, or use a banner photo (photos automatically fall back to our own storage).'));
    };
    xhr.onerror = () => reject(new Error('Cloudinary video upload failed — check your internet, or paste a video URL instead. Banner photos still work (they fall back to our own storage).'));
    xhr.send(form);
  });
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

// Reverse-geocode a pin/GPS point to checkout address fields using free
// OpenStreetMap Nominatim. Called only when the customer taps
// "Use My Current Location" or moves the checkout pin themselves.
export function mapReverseGeocode(data) {
  const a = (data && data.address) || {};
  const area = a.suburb || a.neighbourhood || a.city_district || a.quarter || a.borough || '';
  const city = a.city || a.town || a.village || a.county || '';
  const state = a.state || '';
  const street = [a.house_number, a.road].filter(Boolean).join(' ');
  const building = a.building || a.amenity || a.house_name || '';
  const parts = [];
  for (const p of [building, street, city, state]) {
    if (p && !parts.some((x) => x.toLowerCase() === String(p).toLowerCase())) parts.push(p);
  }
  return {
    address: parts.join(', '),
    area,
    city,
    state,
    pincode: String(a.postcode || '').replace(/\D/g, '').slice(0, 6)
  };
}

export async function reverseGeocode(lat, lng) {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&zoom=18&addressdetails=1`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('Address lookup failed');
  return mapReverseGeocode(await res.json());
}

export const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
export const SHOP = {
  name: 'Pal Electrical Plumbing and Hardware',
  address: "Baul Pal's Chawl, Mahakali Caves Rd, opposite Model Town, MMRDA Colony, Jogeshwari East / Andheri East, Mumbai 400093",
  lat: 19.133737524764538, lng: 72.86980060174882,
  hours: 'Open daily 8:30 AM – 10:00 PM',
  phones: ['9833247309', '8104457588']
};
