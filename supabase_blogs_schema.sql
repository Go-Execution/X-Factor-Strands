-- ==============================================================================
-- X-Factor Peptides - Blogs CMS Table Schema (Supabase)
-- ==============================================================================

-- 1. Create Blogs Table
CREATE TABLE IF NOT EXISTS public.blogs (
    id TEXT PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    date TEXT NOT NULL,
    excerpt TEXT NOT NULL,
    image_url TEXT,
    content TEXT NOT NULL,
    is_published BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Indexes for fast lookup
CREATE INDEX IF NOT EXISTS idx_blogs_slug ON public.blogs(slug);
CREATE INDEX IF NOT EXISTS idx_blogs_published ON public.blogs(is_published);
CREATE INDEX IF NOT EXISTS idx_blogs_created_at ON public.blogs(created_at DESC);

-- 3. Enable Row Level Security (RLS)
ALTER TABLE public.blogs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read access to published blogs" ON public.blogs;
DROP POLICY IF EXISTS "Allow full access for service role on blogs" ON public.blogs;

-- Allow visitors to read published blog articles
CREATE POLICY "Allow public read access to published blogs"
ON public.blogs
FOR SELECT
USING (is_published = true);

-- Allow Admin Server Actions full access
CREATE POLICY "Allow full access for service role on blogs"
ON public.blogs
FOR ALL
USING (true)
WITH CHECK (true);
