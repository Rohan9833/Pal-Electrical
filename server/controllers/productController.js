const mongoose = require("mongoose");
const { Category, Brand, Product } = require("../models");
const { wrap, bad } = require("../middleware/error");
const {
  slugify,
  pageParams,
  fuzzyScore,
  variantCards,
} = require("../utils/helpers");
const {
  resolveImageValue,
  resolveImageList,
} = require("./mediaImageController");
const {
  getHomeCache,
  setHomeCache,
  clearHomeCache,
} = require("../config/redis");

// ---- Admin: products ----

function buildSearchText(p) {
  return [
    p.name,
    p.brand,
    p.categoryName,
    p.subcategoryName,
    p.description,
    ...(p.variants || []).flatMap((v) => [
      v.label,
      v.brand,
      v.description,
      ...(v.attributes || []).flatMap((a) => [a.key, a.value]),
    ]),
  ].join(" ");
}

async function uniqueSlug(base, excludeId) {
  let slug = slugify(base);
  let n = 2;
  while (
    await Product.findOne({
      slug,
      ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    })
  )
    slug = `${slugify(base)}-${n++}`;
  return slug;
}

async function normalizeProduct(body, existing) {
  const name = String(body.name || "").trim();
  if (!name) throw bad("Product name is required");
  const variants = (body.variants || [])
    .filter(
      (v) => v && String(v.label || "").trim() !== "" && Number(v.price) >= 0,
    )
    .map((v) => ({
      ...(v._id && mongoose.isValidObjectId(v._id) ? { _id: v._id } : {}),
      label: String(v.label).trim(),
      brand: String(v.brand || body.brand || "").trim(),
      attributes: (v.attributes || [])
        .filter((a) => a && a.key && a.value)
        .map((a) => ({
          key: String(a.key).trim(),
          value: String(a.value).trim(),
        })),
      price: Number(v.price),
      mrp: v.mrp === "" || v.mrp == null ? null : Number(v.mrp),
      image: v.image || "",
      description: String(v.description || ""),
      images: Array.isArray(v.images) ? v.images.filter(Boolean) : [],
      featured: !!v.featured,
      hidden: !!v.hidden,
    }));
  if (!variants.length)
    throw bad("Add at least one variant with label and price");
  for (const v of variants) {
    v.images = await resolveImageList(v.images);
    v.image = await resolveImageValue(v.image || v.images[0] || "");
    if (!v.images.length && v.image) v.images = [v.image];
  }
  const category = body.category
    ? await Category.findById(body.category).lean()
    : null;
  const subcategory = body.subcategory
    ? await Category.findById(body.subcategory).lean()
    : null;
  const data = {
    name,
    description: String(body.description || ""),
    category: category ? category._id : null,
    subcategory: subcategory ? subcategory._id : null,
    categoryName: category ? category.name : String(body.categoryName || ""),
    subcategoryName: subcategory
      ? subcategory.name
      : String(body.subcategoryName || ""),
    brand: String(body.brand || "").trim(),
    images: await resolveImageList(body.images || []),
    variants,
    featured: !!body.featured,
    hidden: !!body.hidden,
  };
  data.slug =
    existing && existing.name === name
      ? existing.slug
      : await uniqueSlug(name, existing && existing._id);
  data.searchText = buildSearchText(data);
  if (data.brand)
    await Brand.updateOne(
      { slug: slugify(data.brand) },
      { $setOnInsert: { name: data.brand, slug: slugify(data.brand) } },
      { upsert: true },
    );
  return data;
}

async function normalizeVariant(body, fallbackBrand = "", existing = null) {
  const label = String(body.label || "").trim();
  if (!label) throw bad("Variant name is required");
  if (
    body.price === "" ||
    body.price == null ||
    Number(body.price) < 0 ||
    Number.isNaN(Number(body.price))
  )
    throw bad("Variant price is required");
  // variantImages = this variant's own photos (Admin > Variants). Legacy
  // callers send only image/images-for-product; preserve existing on update.
  const rawImages = Array.isArray(body.variantImages)
    ? body.variantImages
    : existing && Array.isArray(existing.images)
      ? existing.images
      : [];
  const images = await resolveImageList(rawImages);
  const image = await resolveImageValue(body.image || images[0] || "");
  return {
    label,
    brand: String(body.brand || fallbackBrand || "").trim(),
    attributes: (body.attributes || [])
      .filter((a) => a && a.key && a.value)
      .map((a) => ({
        key: String(a.key).trim(),
        value: String(a.value).trim(),
      })),
    price: Number(body.price),
    mrp: body.mrp === "" || body.mrp == null ? null : Number(body.mrp),
    image,
    images: images.length ? images : image ? [image] : [],
    description:
      body.description !== undefined
        ? String(body.description || "")
        : String((existing && existing.description) || ""),
    featured:
      body.featured !== undefined
        ? !!body.featured
        : !!(existing && existing.featured),
    hidden:
      body.hidden !== undefined
        ? !!body.hidden
        : !!(existing && existing.hidden),
  };
}

exports.listProducts = wrap(async (req, res) => {
  const {
    search = "",
    category = "",
    subcategory = "",
    brand = "",
    sort = "mixed",
    minPrice,
    maxPrice,
    featured,
  } = req.query;
  const { page, limit } = pageParams(req, 24, 60);
  // Redis: only homepage first 10 (page 1, limit 10, no search/filter).
  const isHomeFirst10 =
    page === 1 &&
    limit === 10 &&
    !search &&
    !category &&
    !subcategory &&
    !brand &&
    !featured &&
    sort === "mixed" &&
    !minPrice &&
    !maxPrice;
  if (isHomeFirst10) {
    const cached = await getHomeCache();
    if (cached) {
      res.set("X-Cache", "HIT");
      return res.json(cached);
    }
  }
  const filter = { hidden: { $ne: true } };
  if (category)
    filter.categoryName = new RegExp(
      `^${String(category).replace(/[-_]/g, " ")}$`,
      "i",
    );
  if (subcategory)
    filter.subcategoryName = new RegExp(
      `^${String(subcategory).replace(/[-_]/g, " ")}$`,
      "i",
    );
  if (brand) {
    const re = new RegExp(
      `^${String(brand).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
      "i",
    );
    filter.$or = [{ brand: re }, { "variants.brand": re }];
  }
  if (featured === "true")
    filter.$and = [
      { $or: [{ featured: true }, { "variants.featured": true }] },
    ];

  let products;
  if (search.trim()) {
    // Text search first, then fuzzy fallback over a bounded candidate set (typo tolerant).
    let textHits = [];
    try {
      textHits = await Product.find({ ...filter, $text: { $search: search } })
        .limit(300)
        .lean();
    } catch {
      textHits = [];
    }
    const pool =
      textHits.length >= 10
        ? textHits
        : await Product.find(filter)
            .sort({ featured: -1, createdAt: -1 })
            .limit(1000)
            .lean();
    products = pool
      .map((p) => ({
        p,
        score: fuzzyScore(
          search,
          `${p.name} ${p.brand} ${p.categoryName} ${p.subcategoryName} ${p.searchText} ${(p.variants || []).map((v) => `${v.label} ${v.brand || ""} ` + (v.attributes || []).map((a) => a.value).join(" ")).join(" ")}`,
        ),
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.p);
  } else {
    products = await Product.find(filter)
      .sort({ featured: -1, createdAt: -1 })
      .limit(1000)
      .lean();
    if (sort === "mixed")
      products.sort(
        (a, b) =>
          b.featured - a.featured || (String(a._id) < String(b._id) ? 1 : -1),
      );
  }

  let cards = products.flatMap(variantCards);
  if (featured === "true") cards = cards.filter((c) => c.featured);
  if (minPrice !== undefined && minPrice !== "")
    cards = cards.filter((c) => c.variant.price >= Number(minPrice));
  if (maxPrice !== undefined && maxPrice !== "")
    cards = cards.filter((c) => c.variant.price <= Number(maxPrice));
  if (sort === "price-asc")
    cards.sort((a, b) => a.variant.price - b.variant.price);
  if (sort === "price-desc")
    cards.sort((a, b) => b.variant.price - a.variant.price);
  if (sort === "name") cards.sort((a, b) => a.name.localeCompare(b.name));

  const total = cards.length;
  const result = {
    cards: cards.slice((page - 1) * limit, page * limit),
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
  if (isHomeFirst10) {
    await setHomeCache(result);
    res.set("X-Cache", "MISS");
  }
  res.json(result);
  // res.json({
  //   cards: cards.slice((page - 1) * limit, page * limit),
  //   total,
  //   page,
  //   limit,
  //   totalPages: Math.max(1, Math.ceil(total / limit)),
  // });
});

exports.searchSuggestions = wrap(async (req, res) => {
  const q = String(req.query.q || "").trim();
  if (q.length < 2) return res.json({ suggestions: [] });
  const products = await Product.find({ hidden: { $ne: true } })
    .select("name slug brand categoryName subcategoryName searchText variants")
    .limit(1000)
    .lean();
  const seen = new Set();
  const out = [];
  const scored = products
    .map((p) => ({
      p,
      score: fuzzyScore(
        q,
        `${p.name} ${p.brand} ${p.categoryName} ${p.subcategoryName} ${p.searchText}`,
      ),
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  for (const { p } of scored) {
    const label = p.brand ? `${p.name} (${p.brand})` : p.name;
    if (!seen.has(label.toLowerCase())) {
      seen.add(label.toLowerCase());
      out.push({ label, slug: p.slug });
    }
    if (out.length >= 8) break;
  }
  res.json({ suggestions: out });
});

exports.getProduct = wrap(async (req, res) => {
  const product =
    (await Product.findOne({
      slug: req.params.slug,
      hidden: { $ne: true },
    }).lean()) ||
    (mongoose.isValidObjectId(req.params.slug)
      ? await Product.findOne({
          _id: req.params.slug,
          hidden: { $ne: true },
        }).lean()
      : null);
  if (!product) return res.status(404).json({ error: "Product not found" });
  product.variants = (product.variants || []).filter((v) => !v.hidden);
  if (!product.variants.length)
    return res.status(404).json({ error: "Product not found" });
  const related = await Product.find({
    hidden: { $ne: true },
    categoryName: product.categoryName,
    _id: { $ne: product._id },
  })
    .sort({ featured: -1, createdAt: -1 })
    .limit(8)
    .lean();
  res.json({
    product,
    relatedCards: related.flatMap(variantCards).slice(0, 8),
  });
});

exports.adminListProducts = wrap(async (req, res) => {
  const { search = "" } = req.query;
  const { page, limit, skip } = pageParams(req, 30);
  const esc = String(search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const filter = search
    ? {
        $or: [
          { name: new RegExp(esc, "i") },
          { brand: new RegExp(esc, "i") },
          { searchText: new RegExp(esc, "i") },
        ],
      }
    : {};
  const [products, total] = await Promise.all([
    Product.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Product.countDocuments(filter),
  ]);
  res.json({
    products,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
});

exports.adminCreateProduct = wrap(async (req, res) => {
  const product = await Product.create(await normalizeProduct(req.body || {}));
  await clearHomeCache();
  res.status(201).json({ product });
});

exports.adminUpdateProduct = wrap(async (req, res) => {
  const existing = await Product.findById(req.params.id);
  if (!existing) return res.status(404).json({ error: "Product not found" });
  Object.assign(existing, await normalizeProduct(req.body || {}, existing));
  await existing.save();
  await clearHomeCache();
  res.json({ product: existing });
});

exports.adminAddVariant = wrap(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ error: "Product not found" });
  const variant = await normalizeVariant(req.body || {}, product.brand);
  product.variants.push(variant);
  for (const img of await resolveImageList(req.body.images || [])) {
    if (!product.images.includes(img)) product.images.push(img);
  }
  if (variant.brand)
    await Brand.updateOne(
      { slug: slugify(variant.brand) },
      { $setOnInsert: { name: variant.brand, slug: slugify(variant.brand) } },
      { upsert: true },
    );
  product.searchText = buildSearchText(product.toObject());
  await product.save();
  await clearHomeCache();
  res
    .status(201)
    .json({ product, variant: product.variants[product.variants.length - 1] });
});

exports.adminUpdateVariant = wrap(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ error: "Product not found" });
  const variant = product.variants.id(req.params.variantId);
  if (!variant) return res.status(404).json({ error: "Variant not found" });
  const parent = req.body.parent || {};
  if (parent.name !== undefined) {
    const name = String(parent.name || "").trim();
    if (!name) throw bad("Product name is required");
    if (name !== product.name) {
      product.name = name;
      product.slug = await uniqueSlug(name, product._id);
    }
  }
  if (parent.description !== undefined)
    product.description = String(parent.description || "");
  if (parent.category !== undefined || parent.subcategory !== undefined) {
    const category = parent.category
      ? await Category.findById(parent.category).lean()
      : null;
    const subcategory = parent.subcategory
      ? await Category.findById(parent.subcategory).lean()
      : null;
    product.category = category ? category._id : null;
    product.subcategory = subcategory ? subcategory._id : null;
    product.categoryName = category ? category.name : product.categoryName;
    product.subcategoryName = subcategory ? subcategory.name : "";
  }
  if (Array.isArray(parent.images))
    product.images = await resolveImageList(parent.images);
  if (parent.featured !== undefined) product.featured = !!parent.featured;
  if (parent.hidden !== undefined) product.hidden = !!parent.hidden;
  Object.assign(
    variant,
    await normalizeVariant(
      req.body || {},
      product.brand,
      variant.toObject ? variant.toObject() : variant,
    ),
  );
  if (product.variants.length === 1) product.brand = variant.brand;
  if (variant.brand)
    await Brand.updateOne(
      { slug: slugify(variant.brand) },
      { $setOnInsert: { name: variant.brand, slug: slugify(variant.brand) } },
      { upsert: true },
    );
  product.searchText = buildSearchText(product.toObject());
  await product.save();
  await clearHomeCache();
  res.json({ product, variant });
});

exports.adminDeleteVariant = wrap(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ error: "Product not found" });
  if (product.variants.length <= 1)
    throw bad(
      "A product must keep at least one variant. Delete the product instead.",
    );
  const variant = product.variants.id(req.params.variantId);
  if (!variant) return res.status(404).json({ error: "Variant not found" });
  if (typeof product.variants.pull === "function")
    product.variants.pull(variant._id);
  else product.variants.splice(product.variants.indexOf(variant), 1);
  product.searchText = buildSearchText(product.toObject());
  await product.save();
  await clearHomeCache();
  res.json({ ok: true, product });
});

exports.adminDeleteProduct = wrap(async (req, res) => {
  await Product.findByIdAndDelete(req.params.id);
  await clearHomeCache();
  res.json({ ok: true });
});

exports.adminDuplicateProduct = wrap(async (req, res) => {
  const src = await Product.findById(req.params.id).lean();
  if (!src) return res.status(404).json({ error: "Product not found" });
  delete src._id;
  delete src.createdAt;
  delete src.updatedAt;
  delete src.__v;
  src.name = `${src.name} (Copy)`;
  src.slug = await uniqueSlug(src.name);
  src.variants = (src.variants || []).map(({ _id, ...v }) => v);
  const product = await Product.create(src);
  await clearHomeCache();
  res.status(201).json({ product });
});

exports.adminBulkPrice = wrap(async (req, res) => {
  const { percent = 0, categoryName = "", brand = "" } = req.body || {};
  const pct = Number(percent);
  if (!pct || pct <= -100) throw bad("Enter a valid percent, e.g. 5 or -5");
  const filter = {};
  if (categoryName) filter.categoryName = categoryName;
  if (brand) filter.brand = brand;
  const products = await Product.find(filter);
  for (const p of products) {
    p.variants.forEach((v) => {
      v.price = Math.max(0, Math.round(v.price * (1 + pct / 100)));
      if (v.mrp) v.mrp = Math.max(v.price, Math.round(v.mrp * (1 + pct / 100)));
    });
    await p.save();
  }
  await clearHomeCache();
  res.json({ ok: true, updated: products.length });
});

exports.adminBulkImport = wrap(async (req, res) => {
  const rows = req.body && req.body.rows;
  if (!Array.isArray(rows) || !rows.length) throw bad("No rows to import");
  const grouped = new Map();
  for (const r of rows) {
    const key = `${r.name}|${r.brand || ""}`;
    if (!grouped.has(key)) grouped.set(key, { ...r, variants: [] });
    const attrs = String(r.variantAttributes || "")
      .split(";")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((pair) => {
        const [k, ...rest] = pair.split("=");
        return { key: (k || "").trim(), value: rest.join("=").trim() };
      })
      .filter((a) => a.key && a.value);
    grouped.get(key).variants.push({
      label: r.variantLabel || "Standard",
      brand: r.brand || "",
      attributes: attrs,
      price: Number(r.price),
      mrp: r.mrp ? Number(r.mrp) : null,
    });
  }
  let created = 0;
  const errors = [];
  for (const item of grouped.values()) {
    try {
      const cat = item.category
        ? await Category.findOne({
            name: new RegExp(`^${item.category}$`, "i"),
            parent: null,
          }).lean()
        : null;
      const sub = item.subcategory
        ? await Category.findOne({
            name: new RegExp(`^${item.subcategory}$`, "i"),
          }).lean()
        : null;
      await Product.create(
        await normalizeProduct({
          name: item.name,
          description: item.description || "",
          category: cat && cat._id,
          subcategory: sub && sub._id,
          categoryName: item.category || "",
          subcategoryName: item.subcategory || "",
          brand: item.brand || "",
          images: String(item.images || "")
            .split("|")
            .map((s) => s.trim())
            .filter(Boolean),
          featured: String(item.featured || "").toLowerCase() === "yes",
          variants: item.variants,
        }),
      );
      created++;
    } catch (e) {
      errors.push(`${item.name}: ${e.message}`);
    }
  }
  await clearHomeCache();
  res.json({ ok: true, created, errors });
});
