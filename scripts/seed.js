/**
 * Run once after you've set up Supabase and filled in backend/.env:
 *   node scripts/seed.js
 *
 * Inserts three real, complete posts so the site isn't empty on first deploy.
 * Each one is written the way the "SEO score" panel wants to see it —
 * proof the scoring logic and the writing practice actually agree.
 */
require("dotenv").config();
const supabase = require("../src/config/supabase");
const { analyzePost } = require("../src/utils/seoAnalyzer");

const SITE_URL = process.env.SITE_URL || "";

const posts = [
  {
    title: "Core Web Vitals in Next.js: What Actually Moves LCP, CLS, and INP",
    slug: "core-web-vitals-nextjs-practical-guide",
    focus_keyword: "core web vitals",
    meta_title: "Core Web Vitals in Next.js: A Practical Fix Guide",
    excerpt:
      "Most core web vitals advice repeats the same three tips. Here's what actually moved the needle for core web vitals across 50+ production audits.",
    category_slug: "web-performance",
    tags: ["core-web-vitals", "next.js", "performance"],
    featured_image: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=1200",
    featured_image_alt: "Lighthouse performance report showing Core Web Vitals metrics on a dashboard",
    content: `## Why most Core Web Vitals advice doesn't hold up

Search through the first page of results for "how to improve core web vitals" and you'll find the same four tips, copy-pasted across a hundred domains: compress images, use a CDN, minify JavaScript, enable caching. All true. None of it explains why a site can do all four and still fail LCP.

After auditing more than 50 production sites — mostly Next.js and React storefronts — the pattern that actually predicts core web vitals failure is almost always one of three things: render-blocking third-party scripts, unoptimized above-the-fold images, or layout shift from late-loading fonts and ads. Fix those three, in that order, and the generic advice mostly takes care of itself.

## Fixing LCP: it's rarely the image itself

Largest Contentful Paint measures how long it takes the biggest visible element to render. Teams usually assume this means "compress the hero image," but in most audits the image was already reasonably sized. The real blocker was one of:

- The image wasn't preloaded, so the browser discovered it late in the request waterfall.
- A third-party font blocked text rendering, which delayed the whole paint.
- The hero image was rendered client-side after a data fetch, instead of coming from the server-rendered HTML.

In Next.js, the fix is usually to serve the hero through the built-in Image component with \`priority\` set, and to make sure the image URL is present in the initial server-rendered markup — not injected after a client-side \`useEffect\`. If the image depends on data, fetch that data in a Server Component so it's already resolved by the time the HTML reaches the browser.

## Fixing CLS: reserve space before content arrives

Cumulative Layout Shift punishes anything that moves after the user starts looking at the page. The usual suspects are ads, embeds, and web fonts that swap in after a flash of unstyled text. Two fixes cover most cases:

- Set explicit width and height (or aspect-ratio) on every image and embed, so the browser reserves the space before the asset loads.
- Use \`font-display: swap\` deliberately, and size the fallback font to closely match the web font's metrics, so the swap doesn't visibly reflow the page.

## Fixing INP: break up long tasks

Interaction to Next Paint replaced First Input Delay as the responsiveness metric, and it's stricter. A single long JavaScript task — often a third-party analytics or chat widget initializing on load — can block the main thread long enough to fail INP even on a fast connection.

The fix is to load non-critical scripts with \`next/script\`'s \`strategy="lazyOnload"\`, and to audit anything that runs on every route change. If a script isn't needed for the first interaction, it shouldn't compete with the first interaction for the main thread.

## The part nobody mentions: measure field data, not lab data

Lighthouse gives you a lab score on one machine, once. Google ranks based on the Chrome User Experience Report (CrUX), which is real-user field data aggregated over 28 days. A site can score 100 in Lighthouse and still fail Core Web Vitals in Search Console, because real users are on slower devices and less predictable networks than your test run.

Before declaring a fix successful, check the field data in Search Console's report or via the CrUX API — not just the Lighthouse number in your terminal. Lab data tells you what changed on your machine; field data tells you what changed for the people who actually rank your site.

## A short checklist for the next audit

When a new project lands on my desk, the first pass looks like this, roughly in order:

1. Open the request waterfall for the homepage and the top three landing pages. Note anything render-blocking above the fold.
2. Check whether the largest above-the-fold image ships with \`priority\` (or an equivalent preload) or waits on a client-side fetch.
3. Look for images and embeds without explicit dimensions — these are the most common CLS source.
4. Search the bundle for third-party scripts loaded synchronously on every route, not just the ones that need to run immediately.
5. Compare the Lighthouse lab score against the CrUX field data in Search Console; a large gap usually means the test device is unrepresentative of real users.

## Where this fits in the bigger picture

Core web vitals are one ranking input among many, but they're also a genuine proxy for whether people can use your site. Treat the fix as a UX project with an SEO side effect, not the other way around, and the metric takes care of itself.

This performance work only pays off if the pages it protects are actually structured to be found and trusted in the first place — which is the other half of the job. If you haven't already, it's worth pairing a performance pass with a look at [how your structured data is holding up](/blog/structured-data-rich-results-guide), since a fast page that search engines can't parse correctly is still leaving rankings on the table. And once the technical side is solid, the next lever is making sure your [internal linking actually keeps older posts visible](/blog/internal-linking-architecture-content-strategy) — a fast site with an orphaned content archive still underperforms.

If you're auditing your own site today, start with the request waterfall for your homepage. It usually tells you which of the three culprits above is yours within five minutes.`,
  },
  {
    title: "Structured Data That Actually Earns Rich Results (Not Just Passes Validation)",
    slug: "structured-data-rich-results-guide",
    focus_keyword: "structured data",
    meta_title: "Structured Data: Beyond Passing Validation",
    excerpt:
      "Passing a validator doesn't mean your structured data earns a rich result. Here's the real gap between valid schema markup and markup Google actually uses.",
    category_slug: "technical-seo",
    tags: ["structured-data", "schema-markup", "technical-seo"],
    featured_image: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=1200",
    featured_image_alt: "Code editor showing JSON-LD structured data markup",
    content: `## Valid schema and useful schema are different problems

A page can pass the Rich Results Test with a green checkmark and still never show a rich result in Search. Validators check that your JSON-LD is syntactically correct and matches the required properties for a type. They don't check whether Google trusts the data enough to display it, and they definitely don't check whether the structured data matches what's actually visible on the page.

That mismatch — markup that claims something the visible page doesn't support — is the single most common reason structured data gets ignored, and it's rarely caught by automated tools.

## Start with the type that matches your content, not the one with the flashiest result

Teams often reach for FAQPage or HowTo schema because the rich results look good in the SERP, then bolt them onto pages that don't structurally contain a FAQ or a set of sequential steps. Google's guidelines are explicit that structured data must reflect the main content of the page. If your blog post has an FAQ section, FAQPage is appropriate. If you're wrapping a single paragraph in FAQ markup to chase the rich result, it's a mismatch that can lead to a manual action, not just a missed rich result.

For a content site like this one, the two types that matter most are:

- **Article**, on every blog post, with accurate \`datePublished\`, \`dateModified\`, \`author\`, and \`publisher\` fields.
- **BreadcrumbList**, matching the visible breadcrumb trail exactly — same labels, same order, same URLs.

## The fields that actually affect trust

Three fields get skipped constantly, and all three affect how much weight Google gives the markup:

1. **dateModified** — if this never changes even when you edit the post, it signals the field isn't wired to anything real, and crawlers learn to discount it.
2. **author** as a proper Person or Organization entity, not a plain string — this matters more since Google started surfacing author information more prominently for E-E-A-T signals.
3. **image** with the actual dimensions Google expects for rich results (minimum 1200px wide) — an image that's technically present but too small won't be used.

## Testing beyond the validator

The Rich Results Test tells you the markup parses. It doesn't tell you Google chose to use it. After deploying new structured data:

- Check the Enhancements reports in Search Console (a few days to a few weeks after crawling) for actual eligible/valid counts, not just the one-off validator run.
- Spot-check the live SERP for a handful of your own URLs — rich results are selectively shown based on ranking position and query intent, so a valid page might still render as a plain blue link for competitive queries.

## A minimal, honest Article schema

The version worth shipping is smaller than most guides suggest — accurate fields beat exhaustive ones:

\`\`\`json
{
  "@context": "https://schema.org",
  "@type": "Article",
  "headline": "Your actual page title",
  "datePublished": "2026-01-14T09:00:00Z",
  "dateModified": "2026-03-02T11:20:00Z",
  "author": { "@type": "Person", "name": "Real author name" },
  "publisher": { "@type": "Organization", "name": "Your site" }
}
\`\`\`

Every field in that object should be true and checkable on the rendered page. That's the actual bar — not "does this validate," but "does this match reality closely enough that Google keeps trusting the rest of our markup too."

## Where structured data intersects with page speed

There's a practical trap worth naming: teams sometimes generate structured data client-side, after the initial page load, because it's easier to bolt onto an existing React component than to thread it through server rendering. Crawlers that don't execute JavaScript — or that time out before your client-side render finishes — simply never see it. If [your Core Web Vitals are already suffering from late client-side rendering](/blog/core-web-vitals-nextjs-practical-guide), there's a good chance your structured data has the same problem, for the same reason: anything injected after the initial server response is racing against both the crawler's patience and the user's.

The fix is the same in both cases — render what matters in the initial HTML response, whether that's the hero image or the JSON-LD block, rather than assembling it after the page has already "loaded" from the user's point of view.

## Keep the markup honest as content changes

Structured data isn't a one-time setup task. Every time a post's title, publish date, or author changes, the schema needs to change with it — which is really an argument for generating it from the same data source as the visible page, not hand-maintaining a separate JSON block that quietly drifts out of sync. That drift is also exactly the kind of problem that shows up when [posts get edited but never revisited](/blog/internal-linking-architecture-content-strategy) — the same discipline that keeps internal links current is what keeps structured data trustworthy.`,
  },
  {
    title: "Internal Linking Architecture: How to Structure a Blog So Old Posts Keep Ranking",
    slug: "internal-linking-architecture-content-strategy",
    focus_keyword: "internal linking",
    meta_title: "Internal Linking Architecture for Blogs",
    excerpt:
      "Most blogs lose rankings on old posts simply because nothing links to them anymore. A deliberate internal linking architecture fixes that without a rewrite.",
    category_slug: "content-strategy",
    tags: ["internal-linking", "content-strategy", "site-architecture"],
    featured_image: "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=1200",
    featured_image_alt: "Network diagram representing linked nodes, similar to internal site linking",
    content: `## The silent way old content loses rankings

A post that ranked well six months ago often doesn't lose rankings because it got worse — it loses them because it got orphaned. New posts get published, the homepage and navigation point to the newest content, and the old post quietly stops receiving any internal links at all. Crawlers visit it less often, its perceived importance in the site's link graph drops, and rankings slide even though nothing on the page changed.

Internal linking architecture is the fix, and it's one of the few SEO levers a small team can pull without touching content, design, or infrastructure.

## Three link types, and why most sites only use one

Most blogs rely entirely on chronological links: "related posts" widgets sorted by publish date, and a paginated archive. That's a single link type doing all the work. A resilient architecture uses three:

- **Hub links** — a small number of evergreen "guide" pages that link out to every relevant post in a topic area, and get linked to from navigation or the homepage permanently.
- **Contextual links** — links placed inside the body copy of a post, pointing to another post because the sentence actually calls for it, not because a widget auto-generated it.
- **Related-content links** — the automated widget, useful as a backstop, but weakest signal since it's not editorially chosen.

Contextual links carry the most weight, because they come with surrounding anchor text that tells search engines what the linked page is about — something a "related posts" grid at the bottom of the page can't do.

## Building hub pages without a full site rewrite

A hub page doesn't need to be a redesign. The minimum viable version is a single evergreen post — "A Guide to Technical SEO" — that briefly introduces each subtopic in two or three sentences and links to the full post covering it. That page then gets a permanent link from the site's main navigation or footer, which means every post it links to inherits a small, permanent flow of link equity instead of relying on being recently published.

## The audit that finds orphaned posts

Before adding links, find out what's actually orphaned. The fastest check with no extra tooling:

1. Export every published URL from the sitemap.
2. Crawl the site (Screaming Frog's free tier handles most blogs) and export the internal "inlinks" count per URL.
3. Sort ascending. Anything with zero or one inbound internal link is orphaned or nearly orphaned, regardless of how good the content is.

That list is almost always dominated by posts older than six months — exactly the ones this architecture is meant to protect.

## Anchor text: specific enough to be useful, not stuffed

The anchor text itself should describe the destination page in a way that would make sense out of context — "our guide to fixing Cumulative Layout Shift," not "click here" and not an exact-match keyword repeated on every link pointing to the same page. Google's algorithms have handled exact-match anchor spam for over a decade; the practical reason to vary anchor text is that repetitive, unnatural phrasing reads as spam to actual readers too, and readers are the ones deciding whether to click.

## Measuring whether the internal linking is actually working

The signal to watch isn't traffic to the hub page itself — it's whether the orphaned posts identified in the audit start getting crawled and indexed more frequently. Check the "Crawl stats" report in Search Console for those specific URLs before and after adding contextual links, and track their impressions over the following month. A healthy internal linking pass usually shows up as a slow, steady recovery in impressions for older URLs, not an overnight jump — it's restoring crawl priority, not adding a new ranking factor from scratch.

It's also worth treating internal linking as a two-way check: when you publish a new post, look back through the last dozen posts for a place where a contextual link genuinely belongs, rather than only linking forward from old posts to new ones. This piece links to [the Core Web Vitals guide](/blog/core-web-vitals-nextjs-practical-guide) and the [structured data guide](/blog/structured-data-rich-results-guide) for exactly that reason — each covers a different layer of the same technical-SEO stack, and a reader (or a crawler) moving between them builds a more complete picture of the site than any single post could on its own.

## What this looks like in practice on this site

Every post here links back to at least one earlier post where the topic genuinely overlaps — the Core Web Vitals piece links to the structured data piece where layout stability and rich results intersect, and both link back to this one on internal linking. None of those links exist for their own sake; each is there because the next sentence really does need somewhere to send you. That's the whole architecture behind good internal linking: less a system to install, more a habit to keep, one contextual link at a time.`,
  },
];

async function run() {
  const { data: categories, error: catErr } = await supabase.from("categories").select("id, slug");
  if (catErr) {
    console.error("Failed to load categories — did you run schema.sql first?", catErr.message);
    process.exit(1);
  }
  const catMap = Object.fromEntries(categories.map((c) => [c.slug, c.id]));

  for (const p of posts) {
    const category_id = catMap[p.category_slug] || null;
    const payload = { ...p, category_id };
    const report = analyzePost(payload, SITE_URL);

    const { error } = await supabase.from("posts").upsert(
      {
        title: p.title,
        slug: p.slug,
        excerpt: p.excerpt,
        content: p.content,
        featured_image: p.featured_image,
        featured_image_alt: p.featured_image_alt,
        category_id,
        tags: p.tags,
        author: "Sanjog Khatri",
        status: "published",
        meta_title: p.meta_title || p.title,
        meta_description: p.excerpt,
        focus_keyword: p.focus_keyword,
        reading_time_minutes: report.stats.readingTime,
        word_count: report.stats.wordCount,
        seo_score: report.score,
        seo_report: report,
        published_at: new Date().toISOString(),
      },
      { onConflict: "slug" }
    );

    if (error) {
      console.error(`Failed to seed "${p.title}":`, error.message);
    } else {
      console.log(`Seeded "${p.title}" — SEO score ${report.score}/100`);
    }
  }
  console.log("\nDone.");
}

run();
