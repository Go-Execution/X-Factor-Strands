'use server';

import { createClient } from '@supabase/supabase-js';
import { revalidatePath } from 'next/cache';
import { blogs as staticBlogs, BlogPost } from '@/data/blogs';
import { sanitizeString } from '@/lib/security';

export interface ManagedBlogPost extends BlogPost {
  isPublished: boolean;
  source?: 'database' | 'static';
  createdAt?: string;
}

// Runtime in-memory fallback store initialized with static articles
let globalBlogsStore: ManagedBlogPost[] = staticBlogs.map((b, idx) => ({
  ...b,
  isPublished: true,
  source: 'static',
  createdAt: new Date(Date.UTC(2026, 8, 3, 12, 0, staticBlogs.length - idx)).toISOString(),
}));

const deletedBlogSlugs = new Set<string>();

function getAdminSupabase() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://qlqquolxsoxsnzcpunes.supabase.co';
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseServiceKey) {
    return null;
  }

  return createClient(supabaseUrl, supabaseServiceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 100);
}

function mapDbBlogRow(row: any): ManagedBlogPost {
  return {
    id: String(row.id),
    slug: String(row.slug),
    title: String(row.title || ''),
    date: String(row.date || new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })),
    excerpt: String(row.excerpt || ''),
    imageUrl: row.image_url || undefined,
    content: String(row.content || ''),
    isPublished: row.is_published !== false,
    source: 'database',
    createdAt: row.created_at || new Date().toISOString(),
  };
}

/**
 * Fetch all blogs (Supabase 'blogs' table merged with static seed blogs & runtime fallback)
 */
export async function fetchAllBlogsAction(): Promise<{
  success: boolean;
  blogs: ManagedBlogPost[];
  dbConnected: boolean;
  warning?: string;
}> {
  const supabase = getAdminSupabase();
  let dbBlogs: ManagedBlogPost[] = [];
  let dbConnected = false;
  let warning: string | undefined;

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('blogs')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data) {
        dbConnected = true;
        dbBlogs = data.map(mapDbBlogRow);
      } else if (error) {
        warning = error.message;
      }
    } catch (err: any) {
      warning = err?.message;
    }
  }

  // Merge DB blogs first (newest first), then any runtime/static blogs not overridden in DB
  const seenSlugs = new Set(dbBlogs.map((b) => b.slug));
  const seenIds = new Set(dbBlogs.map((b) => b.id));
  const merged: ManagedBlogPost[] = [...dbBlogs];

  for (const item of globalBlogsStore) {
    if (!seenSlugs.has(item.slug) && !seenIds.has(item.id) && !deletedBlogSlugs.has(item.slug)) {
      merged.push(item);
      seenSlugs.add(item.slug);
      seenIds.add(item.id);
    }
  }

  return {
    success: true,
    blogs: merged,
    dbConnected,
    warning,
  };
}

/**
 * Fetch published blogs for public /blogs page and sitemap
 */
export async function fetchPublishedBlogsAction(): Promise<ManagedBlogPost[]> {
  const res = await fetchAllBlogsAction();
  return res.blogs.filter((b) => b.isPublished !== false);
}

/**
 * Fetch a single published blog post by slug
 */
export async function fetchBlogBySlugAction(slug: string): Promise<ManagedBlogPost | null> {
  const cleanSlug = (slug || '').trim().toLowerCase();
  if (!cleanSlug) return null;

  const published = await fetchPublishedBlogsAction();
  return published.find((b) => b.slug.toLowerCase() === cleanSlug) || null;
}

/**
 * Create or Update a Blog Post (supports featured image file upload to Supabase Storage)
 */
export async function saveBlogAction(formData: FormData): Promise<{
  success: boolean;
  blog?: ManagedBlogPost;
  error?: string;
  warning?: string;
}> {
  try {
    const rawId = (formData.get('id') as string) || '';
    const title = sanitizeString(formData.get('title') as string, 200);
    const rawSlug = (formData.get('slug') as string) || '';
    const slug = slugify(rawSlug || title);
    const date =
      sanitizeString(formData.get('date') as string, 60) ||
      new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    const excerpt = sanitizeString(formData.get('excerpt') as string, 500);
    const content = ((formData.get('content') as string) || '').trim();
    const isPublishedRaw = formData.get('isPublished');
    const isPublished = isPublishedRaw !== 'false';
    const existingImageUrl = ((formData.get('existingImageUrl') as string) || '').trim();
    const manualImageUrl = ((formData.get('imageUrl') as string) || '').trim();
    const imageFile = formData.get('imageFile') as File | null;

    if (!title || !slug) {
      return { success: false, error: 'Blog title is required.' };
    }
    if (!excerpt) {
      return { success: false, error: 'A short excerpt / summary is required.' };
    }
    if (!content) {
      return { success: false, error: 'Blog article content cannot be empty.' };
    }

    const supabase = getAdminSupabase();
    let finalImageUrl = manualImageUrl || existingImageUrl || '';
    let warning: string | undefined;

    // 1. Upload featured image file if provided
    if (imageFile && imageFile.size > 0) {
      if (!supabase) {
        return { success: false, error: 'Supabase storage is not configured for image uploads.' };
      }

      const fileExt = (imageFile.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
      const fileName = `${slug}-${crypto.randomUUID()}.${fileExt}`;
      const filePath = `blogs/${fileName}`;

      const arrayBuffer = await imageFile.arrayBuffer();
      const { error: uploadError } = await supabase.storage
        .from('product-images')
        .upload(filePath, Buffer.from(arrayBuffer), {
          contentType: imageFile.type || 'image/jpeg',
          cacheControl: '3600',
          upsert: true,
        });

      if (uploadError) {
        return { success: false, error: `Featured image upload failed: ${uploadError.message}` };
      }

      const { data: publicUrlData } = supabase.storage
        .from('product-images')
        .getPublicUrl(filePath);

      finalImageUrl = publicUrlData.publicUrl;
    }

    const id = rawId || `blog_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const nowIso = new Date().toISOString();

    const blogObj: ManagedBlogPost = {
      id,
      slug,
      title,
      date,
      excerpt,
      imageUrl: finalImageUrl || undefined,
      content,
      isPublished,
      source: 'database',
      createdAt: nowIso,
    };

    // 2. Update runtime memory store
    deletedBlogSlugs.delete(slug);
    const existingIdx = globalBlogsStore.findIndex((b) => b.id === id || b.slug === slug);
    if (existingIdx >= 0) {
      blogObj.createdAt = globalBlogsStore[existingIdx].createdAt || nowIso;
      globalBlogsStore[existingIdx] = blogObj;
    } else {
      globalBlogsStore.unshift(blogObj);
    }

    // 3. Persist to Supabase 'blogs' table
    if (supabase) {
      try {
        const { error: dbError } = await supabase.from('blogs').upsert(
          {
            id: blogObj.id,
            slug: blogObj.slug,
            title: blogObj.title,
            date: blogObj.date,
            excerpt: blogObj.excerpt,
            image_url: blogObj.imageUrl || null,
            content: blogObj.content,
            is_published: blogObj.isPublished,
            updated_at: nowIso,
          },
          { onConflict: 'slug' }
        );

        if (dbError) {
          console.error('[SUPABASE blogs UPSERT FAILED]', dbError.message);
          warning = `Saved in session, but Supabase DB returned: ${dbError.message}. Make sure supabase_blogs_schema.sql has been executed in Supabase SQL Editor.`;
        }
      } catch (e: any) {
        warning = e?.message;
      }
    }

    revalidatePath('/blogs');
    revalidatePath(`/blogs/${slug}`);
    revalidatePath('/sitemap.xml');

    return { success: true, blog: blogObj, warning };
  } catch (err: any) {
    console.error('Save blog error:', err);
    return { success: false, error: err?.message || 'Failed to save blog post' };
  }
}

/**
 * Toggle Published / Draft status
 */
export async function toggleBlogPublishedAction(
  blog: { id: string; slug: string; title: string; date: string; excerpt: string; imageUrl?: string; content: string },
  isPublished: boolean
): Promise<{ success: boolean; error?: string }> {
  const existing = globalBlogsStore.find((b) => b.id === blog.id || b.slug === blog.slug);
  if (existing) {
    existing.isPublished = isPublished;
  }

  const supabase = getAdminSupabase();
  if (supabase) {
    try {
      await supabase.from('blogs').upsert(
        {
          id: blog.id,
          slug: blog.slug,
          title: blog.title,
          date: blog.date,
          excerpt: blog.excerpt,
          image_url: blog.imageUrl || null,
          content: blog.content,
          is_published: isPublished,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'slug' }
      );
    } catch (e: any) {
      console.warn('Toggle blog publish warning:', e?.message);
    }
  }

  revalidatePath('/blogs');
  revalidatePath(`/blogs/${blog.slug}`);
  revalidatePath('/sitemap.xml');

  return { success: true };
}

/**
 * Delete a Blog Post
 */
export async function deleteBlogAction(id: string, slug: string): Promise<{ success: boolean; error?: string }> {
  deletedBlogSlugs.add(slug);
  globalBlogsStore = globalBlogsStore.filter((b) => b.id !== id && b.slug !== slug);

  const supabase = getAdminSupabase();
  if (supabase) {
    try {
      await supabase.from('blogs').delete().eq('slug', slug);
    } catch (e: any) {
      console.warn('Delete blog warning:', e?.message);
    }
  }

  revalidatePath('/blogs');
  revalidatePath(`/blogs/${slug}`);
  revalidatePath('/sitemap.xml');

  return { success: true };
}
