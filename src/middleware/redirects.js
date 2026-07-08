const supabase = require("../config/supabase");

/**
 * Checks the redirects table before falling through to normal routing.
 * Lets the admin retire/rename URLs without losing link equity or
 * throwing 404s at crawlers — a real technical-SEO requirement.
 */
async function redirectMiddleware(req, res, next) {
  try {
    const path = req.path;
    const { data, error } = await supabase
      .from("redirects")
      .select("*")
      .eq("from_path", path)
      .maybeSingle();

    if (!error && data) {
      supabase
        .from("redirects")
        .update({ hits: (data.hits || 0) + 1 })
        .eq("id", data.id)
        .then(() => {});
      return res.redirect(data.status_code || 301, data.to_path);
    }
  } catch (err) {
    // Fail open — never let redirect lookups break the site.
    console.error("[redirects] lookup failed", err.message);
  }
  next();
}

module.exports = redirectMiddleware;
