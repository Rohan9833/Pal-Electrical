const { Banner } = require("../models");
const { wrap, bad } = require("../middleware/error");
const { makeCrud } = require("../utils/crud");
const {
  getBannerCache,
  setBannerCache,
  clearBannerCache,
} = require("../config/redis");

exports.listBanners = wrap(async (req, res) => {
  const cached = await getBannerCache();
  if (cached) {
    res.set("X-Cache", "HIT");
    return res.json(cached);
  }
  const now = new Date();
  const banners = await Banner.find({ active: true, manuallyEnded: false })
    .sort({ sortOrder: 1, createdAt: -1 })
    .lean();
  const result = {
    banners: banners.filter(
      (b) =>
        (!b.startAt || new Date(b.startAt) <= now) &&
        (!b.endAt || new Date(b.endAt) >= now),
    ),
  };
  await setBannerCache(result);
  res.set("X-Cache", "MISS");
  res.json(result);
 
});

exports.getBanner = wrap(async (req, res) => {
  const banner = await Banner.findById(req.params.id).lean();
  if (!banner) return res.status(404).json({ error: "Banner not found" });
  res.json({ banner });
});

exports.adminEndBanner = wrap(async (req, res) => {
  const banner = await Banner.findByIdAndUpdate(
    req.params.id,
    { manuallyEnded: true },
    { new: true },
  );
  if (!banner) return res.status(404).json({ error: "Banner not found" });
  await clearBannerCache();
  res.json({ banner });
});

const prepareBanners = async (b) => {
  if (!String(b.title || "").trim()) throw bad("Banner title is required");
  if (!String(b.mediaUrl || "").trim())
    throw bad("Banner image/video URL is required");
  return {
    title: String(b.title).trim(),
    paragraph: String(b.paragraph || ""),
    mediaUrl: String(b.mediaUrl).trim(),
    mediaType: b.mediaType === "video" ? "video" : "image",
    startAt: b.startAt || null,
    endAt: b.endAt || null,
    manuallyEnded: !!b.manuallyEnded,
    active: b.active !== false,
    sortOrder: Number(b.sortOrder) || 0,
  };
};

const bannerCrud = makeCrud(Banner, prepareBanners);
// const bannerCrud = makeCrud(Banner, prepareBanners);
exports.adminListBanners = bannerCrud.list;
exports.adminCreateBanner = wrap(async (req, res) => {
  await bannerCrud.create(req, res);
  await clearBannerCache();
});
exports.adminUpdateBanner = wrap(async (req, res) => {
  await bannerCrud.update(req, res);
  await clearBannerCache();
});
exports.adminDeleteBanner = wrap(async (req, res) => {
  await bannerCrud.remove(req, res);
  await clearBannerCache();
});
