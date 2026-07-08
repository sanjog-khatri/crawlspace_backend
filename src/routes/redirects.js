const express = require("express");
const supabase = require("../config/supabase");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

router.get("/", requireAuth, async (req, res) => {
  const { data, error } = await supabase.from("redirects").select("*").order("created_at", { ascending: false });
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

router.post("/", requireAuth, async (req, res) => {
  const { from_path, to_path, status_code } = req.body || {};
  if (!from_path || !to_path) return res.status(400).json({ error: "from_path and to_path are required" });
  const { data, error } = await supabase
    .from("redirects")
    .insert({ from_path, to_path, status_code: status_code === 302 ? 302 : 301 })
    .select()
    .single();
  if (error) return res.status(500).json({ error: error.message });
  res.status(201).json(data);
});

router.delete("/:id", requireAuth, async (req, res) => {
  const { error } = await supabase.from("redirects").delete().eq("id", req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  res.status(204).end();
});

module.exports = router;
