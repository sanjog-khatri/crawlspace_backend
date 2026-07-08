-- Crawlspace CMS schema
-- Run this in the Supabase SQL editor (or via `supabase db push`) once per project.

create extension if not exists "uuid-ossp";

-- ========== CATEGORIES ==========
create table if not exists categories (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  slug text not null unique,
  description text default '',
  created_at timestamptz default now()
);

-- ========== POSTS ==========
create table if not exists posts (
  id uuid primary key default uuid_generate_v4(),
  title text not null,
  slug text not null unique,
  excerpt text default '',
  content text not null default '',              -- markdown source (source of truth)
  featured_image text default '',
  featured_image_alt text default '',
  category_id uuid references categories(id) on delete set null,
  tags text[] default '{}',
  author text default 'Sanjog Khatri',

  status text not null default 'draft' check (status in ('draft','published')),

  -- SEO metadata
  meta_title text default '',
  meta_description text default '',
  focus_keyword text default '',
  canonical_url text default '',
  og_image text default '',

  -- computed / cached fields (kept in sync by the backend on save)
  reading_time_minutes int default 1,
  word_count int default 0,
  seo_score int default 0,
  seo_report jsonb default '{}'::jsonb,

  published_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_posts_status on posts(status);
create index if not exists idx_posts_published_at on posts(published_at desc);
create index if not exists idx_posts_category on posts(category_id);
create index if not exists idx_posts_tags on posts using gin(tags);

-- ========== REDIRECTS (301/302 management — technical SEO) ==========
create table if not exists redirects (
  id uuid primary key default uuid_generate_v4(),
  from_path text not null unique,
  to_path text not null,
  status_code int not null default 301 check (status_code in (301,302)),
  hits int default 0,
  created_at timestamptz default now()
);

-- ========== VIEWS (basic on-site analytics, powers "most read" for internal linking) ==========
create table if not exists post_views (
  id uuid primary key default uuid_generate_v4(),
  post_id uuid references posts(id) on delete cascade,
  viewed_at timestamptz default now()
);
create index if not exists idx_post_views_post on post_views(post_id);

-- ========== SEED CATEGORIES ==========
insert into categories (name, slug, description) values
  ('Technical SEO', 'technical-seo', 'Crawling, indexing, structured data, Core Web Vitals.'),
  ('Content Strategy', 'content-strategy', 'Keyword research, content architecture, on-page optimisation.'),
  ('Web Performance', 'web-performance', 'Speed, rendering strategy, and the infrastructure behind rankings.')
on conflict (slug) do nothing;
