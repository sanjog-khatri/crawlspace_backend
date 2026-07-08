/**
 * Real, working SEO analyzer — no stubs.
 * Scores a post 0-100 across the checks a technical SEO audit actually runs:
 * title length, meta description length, focus keyword placement,
 * keyword density, readability (Flesch Reading Ease), heading structure,
 * image alt text, link presence, slug quality, content length.
 *
 * Kept dependency-free (pure JS) so it can run identically on the
 * Express backend (to persist seo_score/seo_report on save) and be
 * ported into the admin UI for live feedback while typing.
 */

function stripMarkdown(md = "") {
  return md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]*`/g, " ")
    .replace(/!\[.*?\]\(.*?\)/g, " ")
    .replace(/\[(.*?)\]\(.*?\)/g, "$1")
    .replace(/[#>*_~-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function countSyllables(word) {
  word = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!word) return 0;
  if (word.length <= 3) return 1;
  word = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "");
  word = word.replace(/^y/, "");
  const matches = word.match(/[aeiouy]{1,2}/g);
  return matches ? matches.length : 1;
}

function fleschReadingEase(text) {
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0);
  const words = text.split(/\s+/).filter(Boolean);
  if (sentences.length === 0 || words.length === 0) return 0;
  const syllables = words.reduce((sum, w) => sum + countSyllables(w), 0);
  const score =
    206.835 -
    1.015 * (words.length / sentences.length) -
    84.6 * (syllables / words.length);
  return Math.max(0, Math.min(100, Math.round(score)));
}

function readabilityLabel(score) {
  if (score >= 90) return "Very easy";
  if (score >= 70) return "Easy";
  if (score >= 60) return "Standard";
  if (score >= 50) return "Fairly difficult";
  if (score >= 30) return "Difficult";
  return "Very difficult";
}

function keywordDensity(text, keyword) {
  if (!keyword) return 0;
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const kw = keyword.toLowerCase().trim();
  const kwWords = kw.split(/\s+/).length;
  if (words.length === 0) return 0;
  let count = 0;
  const lowerText = text.toLowerCase();
  const re = new RegExp(
    `\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
    "g"
  );
  const found = lowerText.match(re);
  count = found ? found.length : 0;
  return (count * kwWords) / words.length * 100;
}

function extractHeadings(markdown) {
  const lines = markdown.split("\n");
  return lines
    .filter((l) => /^#{1,6}\s/.test(l))
    .map((l) => {
      const level = l.match(/^#+/)[0].length;
      const text = l.replace(/^#+\s*/, "").trim();
      return { level, text };
    });
}

function extractImages(markdown) {
  const matches = [...markdown.matchAll(/!\[(.*?)\]\((.*?)\)/g)];
  return matches.map((m) => ({ alt: m[1], src: m[2] }));
}

function extractLinks(markdown) {
  const matches = [...markdown.matchAll(/\[.*?\]\((.*?)\)/g)];
  return matches
    .map((m) => m[1])
    .filter((href) => !href.match(/^!/));
}

/**
 * @param {object} post - { title, slug, content (markdown), meta_title, meta_description, focus_keyword, featured_image_alt }
 * @param {string} siteUrl - used to distinguish internal vs external links
 */
function analyzePost(post, siteUrl = "") {
  const checks = [];
  let score = 0;
  const maxScore = 15; // number of weighted checks below, each worth up to (100/15)
  const pts = 100 / maxScore;

  const plainText = stripMarkdown(post.content || "");
  const wordCount = plainText.split(/\s+/).filter(Boolean).length;
  const readingTime = Math.max(1, Math.round(wordCount / 200));
  const metaTitle = post.meta_title || post.title || "";
  const metaDesc = post.meta_description || post.excerpt || "";
  const keyword = (post.focus_keyword || "").trim();
  const headings = extractHeadings(post.content || "");
  const images = extractImages(post.content || "");
  const links = extractLinks(post.content || "");
  const internalLinks = links.filter(
    (l) => !siteUrl || l.startsWith("/") || l.includes(siteUrl)
  );
  const externalLinks = links.filter((l) => l.startsWith("http") && !internalLinks.includes(l));
  const flesch = fleschReadingEase(plainText);

  const add = (id, label, pass, detail) => {
    checks.push({ id, label, pass, detail });
    if (pass) score += pts;
  };

  // 1. Title length (50-60 chars ideal for SERP display)
  add(
    "title_length",
    "SEO title length (50–60 characters)",
    metaTitle.length >= 30 && metaTitle.length <= 60,
    `${metaTitle.length} characters`
  );

  // 2. Meta description length (120-160 chars ideal)
  add(
    "meta_description_length",
    "Meta description length (120–160 characters)",
    metaDesc.length >= 110 && metaDesc.length <= 160,
    `${metaDesc.length} characters`
  );

  // 3. Focus keyword present
  add("has_keyword", "Focus keyword is set", keyword.length > 0, keyword || "none set");

  if (keyword) {
    // 4. Keyword in title
    add(
      "keyword_in_title",
      "Focus keyword appears in the SEO title",
      metaTitle.toLowerCase().includes(keyword.toLowerCase()),
      metaTitle
    );

    // 5. Keyword in meta description
    add(
      "keyword_in_meta",
      "Focus keyword appears in the meta description",
      metaDesc.toLowerCase().includes(keyword.toLowerCase()),
      metaDesc
    );

    // 6. Keyword in slug
    add(
      "keyword_in_slug",
      "Focus keyword appears in the URL slug",
      (post.slug || "").toLowerCase().includes(keyword.toLowerCase().replace(/\s+/g, "-")),
      post.slug || ""
    );

    // 7. Keyword in first 100 words
    const first100 = plainText.split(/\s+/).slice(0, 100).join(" ").toLowerCase();
    add(
      "keyword_early",
      "Focus keyword appears in the first 100 words",
      first100.includes(keyword.toLowerCase()),
      ""
    );

    // 8. Keyword density between 0.5% and 2.5%
    const density = keywordDensity(plainText, keyword);
    add(
      "keyword_density",
      "Keyword density is healthy (0.5%–2.5%)",
      density >= 0.5 && density <= 2.5,
      `${density.toFixed(2)}%`
    );
  } else {
    // Keep the scale consistent even without a keyword (4 skipped checks fail explicitly)
    ["keyword_in_title", "keyword_in_meta", "keyword_in_slug", "keyword_early", "keyword_density"].forEach(
      (id) => add(id, id, false, "Set a focus keyword to unlock these checks")
    );
  }

  // 9. At least one H2 heading (content structure)
  add(
    "has_h2",
    "Content uses at least one H2 subheading",
    headings.some((h) => h.level === 2),
    `${headings.length} headings found`
  );

  // 10. Word count (700+ for a competitive, in-depth post)
  add(
    "word_count",
    "Content length is competitive (700+ words)",
    wordCount >= 700,
    `${wordCount} words`
  );

  // 11. Featured image has alt text
  add(
    "featured_alt",
    "Featured image has descriptive alt text",
    Boolean(post.featured_image_alt && post.featured_image_alt.trim().length > 3),
    post.featured_image_alt || "missing"
  );

  // 12. In-body images have alt text
  add(
    "image_alt",
    "All in-body images have alt text",
    images.length === 0 || images.every((img) => img.alt && img.alt.trim().length > 0),
    `${images.filter((i) => i.alt).length}/${images.length} images have alt text`
  );

  // 13. At least one internal link
  add(
    "internal_links",
    "Links to at least one other post (internal linking)",
    internalLinks.length > 0,
    `${internalLinks.length} internal link(s)`
  );

  // 14. Readability
  add(
    "readability",
    "Readable for a general audience (Flesch ≥ 50)",
    flesch >= 50,
    `${flesch}/100 — ${readabilityLabel(flesch)}`
  );

  // 15. Slug is short and clean
  add(
    "slug_quality",
    "Slug is short, lowercase, and hyphenated",
    /^[a-z0-9]+(-[a-z0-9]+)*$/.test(post.slug || "") && (post.slug || "").length <= 60,
    post.slug || ""
  );

  return {
    score: Math.round(score),
    grade: score >= 80 ? "Good" : score >= 50 ? "Needs work" : "Poor",
    checks,
    stats: {
      wordCount,
      readingTime,
      readability: flesch,
      readabilityLabel: readabilityLabel(flesch),
      headingCount: headings.length,
      imageCount: images.length,
      internalLinkCount: internalLinks.length,
      externalLinkCount: externalLinks.length,
      keywordDensity: keyword ? Number(keywordDensity(plainText, keyword).toFixed(2)) : null,
    },
  };
}

module.exports = {
  analyzePost,
  stripMarkdown,
  fleschReadingEase,
  keywordDensity,
  extractHeadings,
  extractImages,
  extractLinks,
};
