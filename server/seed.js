require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { User, Category, Brand, Product, Banner } = require('./models');
const { slugify } = require('./utils/helpers');

const img = (text) => `https://placehold.co/600x600/png?text=${encodeURIComponent(text)}`;

// Assumes mongoose is already connected. Idempotent: existing admin/categories/
// brands/products/banner are skipped. Returns counts; never logs passwords.
async function seedDatabase() {
  let adminCreated = false;

  // Admin user (change password after first login!)
  const adminMobile = process.env.ADMIN_MOBILE || '9999999999';
  const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';
  let admin = await User.findOne({ mobile: adminMobile });
  if (!admin) {
    admin = await User.create({ name: 'Rohan (Admin)', mobile: adminMobile, passwordHash: await bcrypt.hash(adminPassword, 10), role: 'admin' });
    adminCreated = true;
    console.log(`Admin created: mobile ${adminMobile} (password from ADMIN_PASSWORD env or dummy default - CHANGE IT)`);
  } else console.log('Admin already exists, skipped.');

  const catDefs = [
    ['Electricals', ['Lighting', 'Wires & Cables', 'Switches & Sockets', 'Fans', 'MCB & Protection']],
    ['Plumbing', ['Pipes', 'Taps & Faucets', 'Fittings', 'Bathroom Accessories']],
    ['Hardware', ['Tools', 'Locks & Handles', 'Screws & Fasteners', 'Paint & Adhesives']]
  ];
  const catMap = {};
  for (const [name, subs] of catDefs) {
    let cat = await Category.findOne({ slug: slugify(name) });
    if (!cat) cat = await Category.create({ name, slug: slugify(name) });
    catMap[name] = cat;
    for (const sub of subs) {
      let s = await Category.findOne({ slug: slugify(sub) });
      if (!s) s = await Category.create({ name: sub, slug: slugify(sub), parent: cat._id });
      catMap[sub] = s;
    }
  }

  const brandNames = ['Philips', 'Havells', 'Anchor', 'Polycab', 'Supreme', 'Astral', 'Jaquar', 'Godrej', 'Stanley', 'Local'];
  for (const name of brandNames) {
    await Brand.updateOne({ slug: slugify(name) }, { $setOnInsert: { name, slug: slugify(name) } }, { upsert: true });
  }

  const A = (key, value) => ({ key, value });
  const products = [
    { name: 'LED Bulb', description: 'Energy saving LED bulb, bright white light, 1 year warranty.', category: 'Electricals', subcategory: 'Lighting', brand: 'Philips', featured: true,
      variants: [
        { label: '9W Philips', price: 99, mrp: 149, attributes: [A('Watt', '9W'), A('Brand', 'Philips')] },
        { label: '12W Philips', price: 129, mrp: 199, attributes: [A('Watt', '12W'), A('Brand', 'Philips')] },
        { label: '9W Havells', price: 109, mrp: 159, attributes: [A('Watt', '9W'), A('Brand', 'Havells')] },
        { label: '15W Philips', price: 179, attributes: [A('Watt', '15W'), A('Brand', 'Philips')] }
      ] },
    { name: 'Ceiling Fan 1200mm', description: 'High speed ceiling fan, 3 blades, energy efficient motor.', category: 'Electricals', subcategory: 'Fans', brand: 'Havells', featured: true,
      variants: [
        { label: 'Havells Brown', price: 1899, mrp: 2499, attributes: [A('Size', '1200mm'), A('Brand', 'Havells'), A('Colour', 'Brown')] },
        { label: 'Anchor White', price: 1699, mrp: 2199, attributes: [A('Size', '1200mm'), A('Brand', 'Anchor'), A('Colour', 'White')] }
      ] },
    { name: 'House Wire 1.5 sq mm', description: 'FR house wiring cable, 90 metre coil, ISI marked.', category: 'Electricals', subcategory: 'Wires & Cables', brand: 'Polycab', featured: true,
      variants: [
        { label: '1.5 sq mm Polycab', price: 1450, mrp: 1800, attributes: [A('Size', '1.5 sq mm'), A('Length', '90m'), A('Brand', 'Polycab')] },
        { label: '2.5 sq mm Polycab', price: 2350, mrp: 2900, attributes: [A('Size', '2.5 sq mm'), A('Length', '90m'), A('Brand', 'Polycab')] },
        { label: '1.5 sq mm Local', price: 950, attributes: [A('Size', '1.5 sq mm'), A('Length', '90m'), A('Brand', 'Local')] }
      ] },
    { name: 'Modular Switch 16A', description: 'Modular switch with indicator, fits standard plate.', category: 'Electricals', subcategory: 'Switches & Sockets', brand: 'Anchor',
      variants: [
        { label: '16A Anchor', price: 85, mrp: 120, attributes: [A('Rating', '16A'), A('Brand', 'Anchor')] },
        { label: '6A Anchor', price: 55, mrp: 80, attributes: [A('Rating', '6A'), A('Brand', 'Anchor')] }
      ] },
    { name: 'MCB 32A Single Pole', description: 'Miniature circuit breaker for home protection.', category: 'Electricals', subcategory: 'MCB & Protection', brand: 'Havells',
      variants: [
        { label: '32A Havells', price: 220, mrp: 310, attributes: [A('Rating', '32A'), A('Type', 'Single Pole'), A('Brand', 'Havells')] },
        { label: '16A Havells', price: 195, mrp: 270, attributes: [A('Rating', '16A'), A('Type', 'Single Pole'), A('Brand', 'Havells')] }
      ] },
    { name: 'PVC Pipe', description: 'Strong PVC pipe for water lines and drainage.', category: 'Plumbing', subcategory: 'Pipes', brand: 'Supreme', featured: true,
      variants: [
        { label: '1 inch Supreme', price: 180, mrp: 240, attributes: [A('Size', '1 inch'), A('Material', 'PVC'), A('Brand', 'Supreme')] },
        { label: '1.5 inch Supreme', price: 260, mrp: 340, attributes: [A('Size', '1.5 inch'), A('Material', 'PVC'), A('Brand', 'Supreme')] },
        { label: '1 inch Astral', price: 195, mrp: 255, attributes: [A('Size', '1 inch'), A('Material', 'CPVC'), A('Brand', 'Astral')] }
      ] },
    { name: 'Bathroom Tap', description: 'Chrome finish pillar tap, smooth quarter-turn handle.', category: 'Plumbing', subcategory: 'Taps & Faucets', brand: 'Jaquar', featured: true,
      variants: [
        { label: 'Jaquar Chrome', price: 850, mrp: 1200, attributes: [A('Finish', 'Chrome'), A('Brand', 'Jaquar')] },
        { label: 'Local Chrome', price: 350, mrp: 550, attributes: [A('Finish', 'Chrome'), A('Brand', 'Local')] }
      ] },
    { name: 'Elbow Fitting 90 Degree', description: 'PVC elbow fitting for pipe joints.', category: 'Plumbing', subcategory: 'Fittings', brand: 'Supreme',
      variants: [
        { label: '1 inch', price: 35, mrp: 50, attributes: [A('Size', '1 inch'), A('Material', 'PVC')] },
        { label: '1.5 inch', price: 55, mrp: 80, attributes: [A('Size', '1.5 inch'), A('Material', 'PVC')] }
      ] },
    { name: 'Shower Head', description: 'Overhead shower with rain flow.', category: 'Plumbing', subcategory: 'Bathroom Accessories', brand: 'Jaquar',
      variants: [{ label: 'Standard', price: 650, mrp: 950, attributes: [A('Brand', 'Jaquar')] }] },
    { name: 'Cordless Drill Machine', description: '12V cordless drill with 2 batteries and bit set.', category: 'Hardware', subcategory: 'Tools', brand: 'Stanley', featured: true,
      variants: [
        { label: '12V Stanley', price: 3499, mrp: 4999, attributes: [A('Power', '12V'), A('Brand', 'Stanley')] },
        { label: '12V Local', price: 1799, mrp: 2999, attributes: [A('Power', '12V'), A('Brand', 'Local')] }
      ] },
    { name: 'Door Lock', description: 'Heavy duty mortise door lock with 3 keys.', category: 'Hardware', subcategory: 'Locks & Handles', brand: 'Godrej',
      variants: [
        { label: 'Godrej Mortise', price: 1250, mrp: 1750, attributes: [A('Type', 'Mortise'), A('Brand', 'Godrej')] },
        { label: 'Godrej Rim', price: 780, mrp: 1100, attributes: [A('Type', 'Rim'), A('Brand', 'Godrej')] }
      ] },
    { name: 'Screw Box Assorted', description: 'Assorted wood screws, 200 pieces box.', category: 'Hardware', subcategory: 'Screws & Fasteners', brand: 'Local',
      variants: [{ label: '200 pcs', price: 199, mrp: 299, attributes: [A('Quantity', '200 pcs')] }] }
  ];

  let created = 0;
  let bannerCreated = false;
  for (const p of products) {
    const slug = slugify(p.name);
    if (await Product.findOne({ slug })) continue;
    const variants = p.variants.map((v) => ({ ...v, image: img(`${p.name} ${v.label}`) }));
    await Product.create({
      name: p.name, slug, description: p.description,
      category: catMap[p.category]._id, subcategory: catMap[p.subcategory]._id,
      categoryName: p.category, subcategoryName: p.subcategory, brand: p.brand,
      images: [img(p.name), img(`${p.name} side view`)],
      variants, featured: !!p.featured,
      searchText: [p.name, p.brand, p.category, p.subcategory, p.description,
        ...variants.flatMap((v) => [v.label, ...v.attributes.flatMap((a) => [a.key, a.value])])].join(' ')
    });
    created++;
  }
  console.log(`Products created: ${created} (existing skipped)`);

  if (!(await Banner.countDocuments())) {
    await Banner.create({
      title: 'Grand Opening Offer',
      paragraph: 'Welcome to Pal Electrical Plumbing and Hardware online store! Order electrical, plumbing and hardware products from home. Same-day delivery in Andheri East, Andheri West, Jogeshwari, Vile Parle, Powai, Marol and Sakinaka. Call 9833247309 or 8104457588 for offers and repair services like motor rewinding and house wiring.',
      mediaUrl: img('Pal Electrical - Grand Opening Offer'), mediaType: 'image', active: true
    });
    bannerCreated = true;
    console.log('Sample banner created.');
  }

  const counts = {
    adminCreated,
    categories: await Category.countDocuments(),
    brands: await Brand.countDocuments(),
    productsCreated: created,
    products: await Product.countDocuments(),
    bannerCreated,
    banners: await Banner.countDocuments()
  };
  console.log('Seed complete.', counts);
  return counts;
}

async function main() {
  if (!process.env.MONGO_URI) { console.error('Set MONGO_URI in server/.env first'); process.exit(1); }
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected. Seeding Pal Electrical dummy data...');
  await seedDatabase();
  await mongoose.disconnect();
}

if (require.main === module) {
  main().catch((err) => { console.error(err); process.exit(1); });
}

module.exports = { seedDatabase };
