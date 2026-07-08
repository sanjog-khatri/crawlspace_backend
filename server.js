require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const redirectMiddleware = require("./src/middleware/redirects");
const authRoutes = require("./src/routes/auth");
const postRoutes = require("./src/routes/posts");
const categoryRoutes = require("./src/routes/categories");
const redirectRoutes = require("./src/routes/redirects");
const rssRoutes = require("./src/routes/rss");

const app = express();
const PORT = process.env.PORT || 4000;

app.use(helmet());
app.use(
  cors({
    origin: process.env.FRONTEND_URL ? process.env.FRONTEND_URL.split(",") : "*",
  })
);
app.use(express.json({ limit: "2mb" }));

// Basic abuse protection on write endpoints
const writeLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 200 });
app.use("/api/auth", writeLimiter);

// Technical SEO: honour 301/302s before anything else
app.use(redirectMiddleware);

app.get("/health", (req, res) => res.json({ status: "ok", time: new Date().toISOString() }));

app.use("/api/auth", authRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/redirects", redirectRoutes);
app.use("/rss.xml", rssRoutes);

app.use((req, res) => res.status(404).json({ error: "Not found" }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

app.listen(PORT, () => {
  console.log(`Crawlspace API listening on port ${PORT}`);
});
