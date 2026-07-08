const express = require("express");
const supabase = require("../config/supabase");

const router = express.Router();
const SITE_URL = process.env.SITE_URL || "https://example.com";
const SITE_NAME = "Crawlspace";
const SITE_DESCRIPTION = "Technical SEO, content strategy, and web performance, from the inside.";

function escapeXml(str = "") {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

router.get("/", async (req, res) => {
  const { data: posts, error } = await supabase
    .from("posts")
    .select("title,slug,excerpt,published_at,author")
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .limit(30);

  if (error) return res.status(500).send("Failed to generate feed");

  const items = (posts || [])
    .map(
      (p) => `
    <item>
      <title>${escapeXml(p.title)}</title>
      <link>${SITE_URL}/blog/${p.slug}</link>
      <guid isPermaLink="true">${SITE_URL}/blog/${p.slug}</guid>
      <pubDate>${new Date(p.published_at).toUTCString()}</pubDate>
      <author>${escapeXml(p.author)}</author>
      <description>${escapeXml(p.excerpt)}</description>
    </item>`
    )
    .join("");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${SITE_NAME}</title>
    <link>${SITE_URL}</link>
    <description>${SITE_DESCRIPTION}</description>
    <language>en-us</language>
    <atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml" />
    ${items}
  </channel>
</rss>`;

  res.set("Content-Type", "application/rss+xml; charset=utf-8");
  res.send(xml);
});

module.exports = router;
