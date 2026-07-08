const express = require("express");
const supabase = require("../config/supabase");
const { requireAuth } = require("../middleware/auth");
const { analyzePost } = require("../utils/seoAnalyzer");

const router = express.Router();
const SITE_URL = process.env.SITE_URL || "";

function slugify(str) {
  return str
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

// ---------- PUBLIC: list published posts (supports pagination, category, tag, search) ----------
router.get("/", async (req, res) => {
  const { page = 1, limit = 10, category, tag, q } = req.query;
  const from = (Number(page) - 1) * Number(limit);
  const to = from + Number(limit) - 1;

  let query = supabase
    .from("posts")
    .select("id,title,slug,excerpt,featured_image,featured_image_alt,tags,author,published_at,reading_time_minutes,category_id,categories(name,slug)", {
      count: "exact",
    })
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .range(from, to);

  if (category) query = query.eq("categories.slug", category);
  if (tag) query = query.contains("tags", [tag]);
  if (q) query = query.or(`title.ilike.%${q}%,excerpt.ilike.%${q}%,content.ilike.%${q}%`);

  const { data, error, count } = await query;
  if (error) return res.status(500).json({ error: error.message });
  res.json({ posts: data, total: count, page: Number(page), limit: Number(limit) });
});

// ---------- PUBLIC: all slugs + updated_at for sitemap.xml ----------
router.get("/sitemap-data", async (req, res) => {
  const { data, error } = await supabase
    .from("posts")
    .select("slug, updated_at, published_at")
    .eq("status", "published");
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// ---------- PUBLIC: single post by slug (+ view tracking + related posts) ----------
router.get("/slug/:slug", async (req, res) => {
  const { data: post, error } = await supabase
    .from("posts")
    .select("*, categories(name,slug)")
    .eq("slug", req.params.slug)
    .eq("status", "published")
    .maybeSingle();

  if (error) return res.status(500).json({ error: error.message });
  if (!post) return res.status(404).json({ error: "Post not found" });

  // fire-and-forget view tracking
  supabase.from("post_views").insert({ post_id: post.id }).then(() => {});

  // related posts: same category or overlapping tags, most recent first
  let related = [];
  if (post.category_id || (post.tags && post.tags.length)) {
    const { data: relatedData } = await supabase
      .from("posts")
      .select("title,slug,excerpt,featured_image,published_at")
      .eq("status", "published")
      .neq("id", post.id)
      .or(
        [
          post.category_id ? `category_id.eq.${post.category_id}` : null,
          post.tags && post.tags.length ? `tags.ov.{${post.tags.join(",")}}` : null,
        ]
          .filter(Boolean)
          .join(",")
      )
      .order("published_at", { ascending: false })
      .limit(3);
    related = relatedData || [];
  }

  res.json({ post, related });
});

// ---------- ADMIN: list ALL posts (draft + published) ----------
router.get("/admin/all", requireAuth, async (req, res) => {
  const { data, error } = await supabase
    .from("posts")
    .select("id,title,slug,status,seo_score,updated_at,published_at,categories(name)")
    .order("updated_at", { ascending: false });
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// ---------- ADMIN: get single post by id (drafts included) ----------
router.get("/admin/:id", requireAuth, async (req, res) => {
  const { data, error } = await supabase.from("posts").select("*").eq("id", req.params.id).maybeSingle();
  if (error) return res.status(500).json({ error: error.message });
  if (!data) return res.status(404).json({ error: "Post not found" });
  res.json(data);
});

// ---------- ADMIN: analyze without saving (live SEO score while editing) ----------
router.post("/analyze", requireAuth, (req, res) => {
  const report = analyzePost(req.body, SITE_URL);
  res.json(report);
});

// ---------- ADMIN: create ----------
router.post("/", requireAuth, async (req, res) => {
  const body = req.body || {};
  if (!body.title) return res.status(400).json({ error: "Title is required" });

  const slug = body.slug ? slugify(body.slug) : slugify(body.title);
  const report = analyzePost({ ...body, slug }, SITE_URL);

  const insertPayload = {
    title: body.title,
    slug,
    excerpt: body.excerpt || "",
    content: body.content || "",
    featured_image: body.featured_image || "",
    featured_image_alt: body.featured_image_alt || "",
    category_id: body.category_id || null,
    tags: body.tags || [],
    author: body.author || "Sanjog Khatri",
    status: body.status === "published" ? "published" : "draft",
    meta_title: body.meta_title || body.title,
    meta_description: body.meta_description || body.excerpt || "",
    focus_keyword: body.focus_keyword || "",
    canonical_url: body.canonical_url || "",
    og_image: body.og_image || body.featured_image || "",
    reading_time_minutes: report.stats.readingTime,
    word_count: report.stats.wordCount,
    seo_score: report.score,
    seo_report: report,
    published_at: body.status === "published" ? new Date().toISOString() : null,
  };

  const { data, error } = await supabase.from("posts").insert(insertPayload).select().single();
  if (error) return res.status(500).json({ error: error.message });
  res.status(201).json(data);
});

// ---------- ADMIN: update ----------
router.put("/:id", requireAuth, async (req, res) => {
  const body = req.body || {};
  const slug = body.slug ? slugify(body.slug) : undefined;

  const { data: existing, error: fetchErr } = await supabase
    .from("posts")
    .select("*")
    .eq("id", req.params.id)
    .maybeSingle();
  if (fetchErr) return res.status(500).json({ error: fetchErr.message });
  if (!existing) return res.status(404).json({ error: "Post not found" });

  const merged = { ...existing, ...body, slug: slug || existing.slug };
  const report = analyzePost(merged, SITE_URL);

  const updatePayload = {
    title: merged.title,
    slug: merged.slug,
    excerpt: merged.excerpt || "",
    content: merged.content || "",
    featured_image: merged.featured_image || "",
    featured_image_alt: merged.featured_image_alt || "",
    category_id: merged.category_id || null,
    tags: merged.tags || [],
    author: merged.author || "Sanjog Khatri",
    status: merged.status === "published" ? "published" : "draft",
    meta_title: merged.meta_title || merged.title,
    meta_description: merged.meta_description || merged.excerpt || "",
    focus_keyword: merged.focus_keyword || "",
    canonical_url: merged.canonical_url || "",
    og_image: merged.og_image || merged.featured_image || "",
    reading_time_minutes: report.stats.readingTime,
    word_count: report.stats.wordCount,
    seo_score: report.score,
    seo_report: report,
    updated_at: new Date().toISOString(),
    published_at:
      merged.status === "published" ? existing.published_at || new Date().toISOString() : existing.published_at,
  };

  const { data, error } = await supabase
    .from("posts")
    .update(updatePayload)
    .eq("id", req.params.id)
    .select()
    .single();
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// ---------- ADMIN: delete ----------
router.delete("/:id", requireAuth, async (req, res) => {
  const { error } = await supabase.from("posts").delete().eq("id", req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  res.status(204).end();
});

module.exports = router;
