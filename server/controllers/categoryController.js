const { Category, Brand, Product } = require("../models");
const { wrap, bad } = require("../middleware/error");
const { slugify } = require("../utils/helpers");
const { makeCrud } = require("../utils/crud");
const {
  getCategoryCache,
  setCategoryCache,
  clearCategoryCache,
} = require("../config/redis");

exports.listCategories = wrap(async (req, res) => {
  const cached = await getCategoryCache();
  if (cached) {
    res.set("X-Cache", "HIT");
    return res.json(cached);
  }
  const cats = await Category.find().sort({ sortOrder: 1, name: 1 }).lean();
  const roots = cats
    .filter((c) => !c.parent)
    .map((c) => ({
      ...c,
      subcategories: cats.filter((s) => String(s.parent) === String(c._id)),
    }));
  res.json({ categories: roots });
});

exports.listBrands = wrap(async (req, res) => {
  const [productBrands, variantBrands] = await Promise.all([
    Product.distinct("brand", { hidden: { $ne: true } }),
    Product.distinct("variants.brand", { hidden: { $ne: true } }),
  ]);
  const seen = new Map();
  for (const b of [...productBrands, ...variantBrands]) {
    const name = String(b || "").trim();
    if (name && !seen.has(name.toLowerCase()))
      seen.set(name.toLowerCase(), name);
  }
  const brands = [...seen.values()]
    .sort((a, b) => a.localeCompare(b))
    .map((name) => ({ _id: name, name }));
  res.json({ brands });
});

const prepareCategories = async (b) => {
  if (!String(b.name || "").trim()) throw bad("Category name is required");
  return {
    name: String(b.name).trim(),
    slug: slugify(b.name),
    parent: b.parent || null,
    image: b.image || "",
    sortOrder: Number(b.sortOrder) || 0,
  };
};

const prepareBrands = async (b) => {
  if (!String(b.name || "").trim()) throw bad("Brand name is required");
  return { name: String(b.name).trim(), slug: slugify(b.name) };
};

const categoryCrud = makeCrud(Category, prepareCategories);
exports.adminListCategories = categoryCrud.list;
exports.adminCreateCategory = wrap(async (req, res) => { await categoryCrud.create(req, res); await clearCategoryCache(); });
exports.adminUpdateCategory = wrap(async (req, res) => { await categoryCrud.update(req, res); await clearCategoryCache(); });
exports.adminDeleteCategory = wrap(async (req, res) => { await categoryCrud.remove(req, res); await clearCategoryCache(); });

const brandCrud = makeCrud(Brand, prepareBrands);
exports.adminListBrands = brandCrud.list;
exports.adminCreateBrand = brandCrud.create;
exports.adminUpdateBrand = brandCrud.update;
exports.adminDeleteBrand = brandCrud.remove;
