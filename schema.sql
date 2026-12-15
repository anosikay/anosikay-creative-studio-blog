-- 1. Create categories table
CREATE TABLE IF NOT EXISTS categories (
  id SERIAL PRIMARY KEY,
  name VARCHAR(50) UNIQUE NOT NULL,
  slug VARCHAR(50) UNIQUE NOT NULL,
  devto_tag VARCHAR(50) NOT NULL
);

-- 2. Seed the 8 Anosikay Creative Studio categories
INSERT INTO categories (name, slug, devto_tag) VALUES
  ('Design', 'design', 'design'),
  ('Programming', 'programming', 'programming'),
  ('Tech', 'tech', 'tech'),
  ('Finance', 'finance', 'fintech'),
  ('Beauty', 'beauty', 'design'),
  ('News', 'news', 'news'),
  ('Fashion', 'fashion', 'design'),
  ('Entertainment', 'entertainment', 'gamedev')
ON CONFLICT (slug) DO NOTHING;

-- 3. Create posts table
CREATE TABLE IF NOT EXISTS posts (
  id SERIAL PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  excerpt TEXT,
  content TEXT NOT NULL,
  category_id INT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  reading_time INT NOT NULL DEFAULT 1,
  cover_image_url TEXT,
  cover_source VARCHAR(20) NOT NULL DEFAULT 'none' CHECK (cover_source IN ('api', 'upload', 'none')),
  cover_credit VARCHAR(150),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  published_at TIMESTAMPTZ
);