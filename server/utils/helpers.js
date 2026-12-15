// Shared helpers: pagination, slug, fuzzy search, product cards,
// priority-area check, bill amount-in-words.
const PRIORITY_AREAS = ['andheri east', 'andheri west', 'andheri', 'jogeshwari', 'vile parle', 'powai', 'marol', 'sakinaka'];
const PRIORITY_PINCODES = ['400069', '400093', '400099', '400053', '400058', '400057', '400056', '400076', '400072', '400059', '400060', '400047', '400049', '400102'];
const SHOP = { lat: 19.133737524764538, lng: 72.86980060174882 };

const slugify = (s = '') => String(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'item';


const pageParams = (req, defLimit = 24, max = 100) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(max, Math.max(1, parseInt(req.query.limit) || defLimit));
  return { page, limit, skip: (page - 1) * limit };
};

const publicUser = (u) => ({ id: u._id, name: u.name, mobile: u.mobile || '', email: u.email || '', role: u.role, addresses: u.addresses || [] });

// Fuzzy helpers: subsequence + edit-distance tolerant matching for typo search.

function editDistance(a, b) {
  const m = a.length, n = b.length; if (Math.abs(m - n) > 2) return 99;
  const dp = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return dp[m][n];
}

function fuzzyScore(query, text) {
  const q = query.toLowerCase().trim(); const t = (text || '').toLowerCase();
  if (!q) return 1;
  if (t.includes(q)) return 100 - t.indexOf(q);
  let best = 0;
  for (const word of t.split(/[^a-z0-9]+/).filter(Boolean)) {
    for (const qw of q.split(/\s+/)) {
      const d = editDistance(qw, word);
      if (d === 0) best = Math.max(best, 90);
      else if (d === 1 && qw.length >= 4) best = Math.max(best, 70);
      else if (d === 2 && qw.length >= 7) best = Math.max(best, 50);
      else if (word.startsWith(qw) && qw.length >= 3) best = Math.max(best, 60);
    }
  }
  return best;
}

function variantCards(product) {
  return (product.variants || []).filter((v) => !v.hidden).map((v) => ({
    cardId: `${product._id}:${v._id}`,
    productId: product._id, slug: product.slug, name: product.name,
    description: v.description || product.description, brand: v.brand || product.brand,
    categoryName: product.categoryName, subcategoryName: product.subcategoryName,
    featured: !!(product.featured || v.featured),
    image: v.image || (v.images && v.images[0]) || (product.images && product.images[0]) || '',
    variant: v
  }));
}

function isPriority({ area = '', address = '', pincode = '', lat, lng }) {
  const text = `${area} ${address}`.toLowerCase();
  if (PRIORITY_AREAS.some((a) => text.includes(a))) return true;
  if (PRIORITY_PINCODES.includes(String(pincode).trim())) return true;
  if (lat && lng) {
    const dLat = (Number(lat) - SHOP.lat) * 111; const dLng = (Number(lng) - SHOP.lng) * 102;
    if (Math.sqrt(dLat * dLat + dLng * dLng) <= 9) return true; // ~Andheri + nearby, internal only
  }
  return false;
}

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
function amountInWordsIndian(amount) {
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const two = (n) => (n < 20 ? ones[n] : `${tens[Math.floor(n / 10)]}${n % 10 ? ' ' + ones[n % 10] : ''}`);
  const three = (n) => `${n >= 100 ? ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' : '') : ''}${n % 100 ? two(n % 100) : ''}`;
  function words(n) {
    if (n === 0) return 'Zero';
    const parts = [];
    const crore = Math.floor(n / 10000000); n %= 10000000;
    const lakh = Math.floor(n / 100000); n %= 100000;
    const thousand = Math.floor(n / 1000); n %= 1000;
    if (crore) parts.push(`${words(crore)} Crore`);
    if (lakh) parts.push(`${two(lakh)} Lakh`);
    if (thousand) parts.push(`${two(thousand)} Thousand`);
    if (n) parts.push(three(n));
    return parts.join(' ');
  }
  const rupees = Math.floor(amount);
  const paise = Math.round((amount - rupees) * 100);
  return `${words(rupees)} Rupees${paise ? ` and Paise ${two(paise)}` : ''} Only`;
}

module.exports = {
  PRIORITY_AREAS, PRIORITY_PINCODES, SHOP, slugify, pageParams, publicUser,
  editDistance, fuzzyScore, variantCards, isPriority, r2, amountInWordsIndian
};
