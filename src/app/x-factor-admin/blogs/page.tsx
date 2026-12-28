'use client';

import * as React from 'react';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  FileText,
  Plus,
  Pencil,
  Trash2,
  Search,
  RefreshCw,
  Loader2,
  ExternalLink,
  CheckCircle2,
  EyeOff,
  Image as ImageIcon,
  Calendar,
  Eye,
  Upload,
  Heading2,
  Heading3,
  List,
  AlertTriangle,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  fetchAllBlogsAction,
  saveBlogAction,
  deleteBlogAction,
  toggleBlogPublishedAction,
  ManagedBlogPost,
} from './actions';

function toSlug(val: string) {
  return val
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function getTodayLabel() {
  return new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function AdminBlogsPage() {
  const [blogs, setBlogs] = useState<ManagedBlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [dbWarning, setDbWarning] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Modal & Editor State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [autoSlug, setAutoSlug] = useState(true);
  const [previewMode, setPreviewMode] = useState(false);

  const [formData, setFormData] = useState({
    title: '',
    slug: '',
    date: getTodayLabel(),
    excerpt: '',
    imageUrl: '',
    existingImageUrl: '',
    content: '',
    isPublished: true,
  });

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const loadBlogs = async () => {
    setLoading(true);
    try {
      const res = await fetchAllBlogsAction();
      if (res.success) {
        setBlogs(res.blogs);
        if (!res.dbConnected && res.warning) {
          setDbWarning(res.warning);
        } else {
          setDbWarning(null);
        }
      }
    } catch {
      toast.error('Failed to load blog posts');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBlogs();
  }, []);

  const handleOpenCreate = () => {
    setEditingId(null);
    setAutoSlug(true);
    setPreviewMode(false);
    setImageFile(null);
    setImagePreview(null);
    setFormData({
      title: '',
      slug: '',
      date: getTodayLabel(),
      excerpt: '',
      imageUrl: '',
      existingImageUrl: '',
      content: '',
      isPublished: true,
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (blog: ManagedBlogPost) => {
    setEditingId(blog.id);
    setAutoSlug(false);
    setPreviewMode(false);
    setImageFile(null);
    setImagePreview(blog.imageUrl || null);
    setFormData({
      title: blog.title,
      slug: blog.slug,
      date: blog.date,
      excerpt: blog.excerpt,
      imageUrl: '',
      existingImageUrl: blog.imageUrl || '',
      content: blog.content,
      isPublished: blog.isPublished !== false,
    });
    setIsModalOpen(true);
  };

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => setImagePreview(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const insertSnippet = (snippet: string) => {
    setFormData((prev) => ({
      ...prev,
      content: prev.content ? `${prev.content}\n\n${snippet}` : snippet,
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const fd = new FormData();
      if (editingId) fd.append('id', editingId);
      fd.append('title', formData.title);
      fd.append('slug', formData.slug || toSlug(formData.title));
      fd.append('date', formData.date);
      fd.append('excerpt', formData.excerpt);
      fd.append('content', formData.content);
      fd.append('isPublished', String(formData.isPublished));
      if (formData.existingImageUrl) fd.append('existingImageUrl', formData.existingImageUrl);
      if (formData.imageUrl) fd.append('imageUrl', formData.imageUrl);
      if (imageFile) fd.append('imageFile', imageFile);

      const res = await saveBlogAction(fd);
      if (res.success) {
        if (res.warning) {
          toast.warning(res.warning);
        } else {
          toast.success(editingId ? 'Blog post updated & live!' : 'Blog post published!');
        }
        setIsModalOpen(false);
        await loadBlogs();
      } else {
        toast.error(res.error || 'Failed to save blog post');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Error saving blog post');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTogglePublished = async (blog: ManagedBlogPost) => {
    try {
      await toggleBlogPublishedAction(blog, !blog.isPublished);
      toast.success(!blog.isPublished ? `"${blog.title}" published!` : `"${blog.title}" moved to drafts`);
      await loadBlogs();
    } catch {
      toast.error('Failed to update blog status');
    }
  };

  const handleDelete = async (blog: ManagedBlogPost) => {
    if (!window.confirm(`Are you sure you want to delete "${blog.title}"?`)) return;
    try {
      await deleteBlogAction(blog.id, blog.slug);
      toast.success('Blog post deleted');
      await loadBlogs();
    } catch {
      toast.error('Failed to delete blog post');
    }
  };

  const filteredBlogs = blogs.filter((b) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      b.title.toLowerCase().includes(q) ||
      b.slug.toLowerCase().includes(q) ||
      b.excerpt.toLowerCase().includes(q)
    );
  });

  const publishedCount = blogs.filter((b) => b.isPublished !== false).length;
  const draftCount = blogs.length - publishedCount;

  const renderMarkdownPreview = (content: string) => {
    return content.split('\n').map((line, index) => {
      if (line.startsWith('## ')) {
        return (
          <h2 key={index} className="text-xl font-display font-bold mt-6 mb-3 text-white border-b border-border/50 pb-1.5">
            {line.replace('## ', '')}
          </h2>
        );
      }
      if (line.startsWith('### ')) {
        return (
          <h3 key={index} className="text-lg font-display font-semibold mt-4 mb-2 text-accent">
            {line.replace('### ', '')}
          </h3>
        );
      }
      if (line.startsWith('* ') || line.startsWith('- ')) {
        return (
          <li key={index} className="ml-5 list-disc mb-1.5 text-muted-foreground text-sm">
            {line.replace(/^[\*-]\s+/, '')}
          </li>
        );
      }
      if (line.trim() === '') {
        return <div key={index} className="h-2" />;
      }
      return (
        <p key={index} className="mb-3 text-muted-foreground text-sm leading-relaxed">
          {line}
        </p>
      );
    });
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-white tracking-wide flex items-center gap-2.5">
            <FileText className="w-6 h-6 text-accent" /> Blog &amp; Article Management
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Upload, edit, and publish research articles directly to your website&apos;s <span className="text-accent font-mono">/blogs</span> section.
          </p>
        </div>
        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <Button
            onClick={handleOpenCreate}
            className="flex-1 sm:flex-none bg-primary text-white hover:bg-primary/90 text-xs sm:text-sm h-10 gap-2 font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New Blog Post
          </Button>
          <Button onClick={loadBlogs} variant="outline" size="sm" className="border-border text-xs h-10 gap-1.5 cursor-pointer">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </Button>
        </div>
      </div>

      {/* Optional Supabase setup notice if table not created yet */}
      {dbWarning && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 flex items-start gap-3 text-xs text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-amber-300">Supabase `blogs` Table Setup Required for Permanent Storage</p>
            <p className="text-amber-200/80 mt-0.5">
              Run <code className="font-mono bg-black/40 px-1.5 py-0.5 rounded">supabase_blogs_schema.sql</code> once in your Supabase SQL Editor so newly uploaded blogs persist permanently across deployments. ({dbWarning})
            </p>
          </div>
        </div>
      )}

      {/* Metrics Row */}
      <div className="grid grid-cols-3 gap-3.5 sm:gap-6">
        <Card className="bg-card border-border shadow-md">
          <CardHeader className="flex flex-row items-center justify-between pb-1 p-4 sm:p-5">
            <CardTitle className="text-xs font-medium text-muted-foreground">Total Articles</CardTitle>
            <FileText className="w-4 h-4 text-accent" />
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
            <div className="text-xl sm:text-2xl font-bold text-white font-mono">{blogs.length}</div>
            <p className="text-[11px] text-muted-foreground mt-0.5">All blog posts</p>
          </CardContent>
        </Card>

        <Card className="bg-card border-border shadow-md">
          <CardHeader className="flex flex-row items-center justify-between pb-1 p-4 sm:p-5">
            <CardTitle className="text-xs font-medium text-muted-foreground">Published Live</CardTitle>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
            <div className="text-xl sm:text-2xl font-bold text-emerald-400 font-mono">{publishedCount}</div>
            <p className="text-[11px] text-muted-foreground mt-0.5">Visible on /blogs</p>
          </CardContent>
        </Card>

        <Card className="bg-card border-border shadow-md">
          <CardHeader className="flex flex-row items-center justify-between pb-1 p-4 sm:p-5">
            <CardTitle className="text-xs font-medium text-muted-foreground">Drafts / Hidden</CardTitle>
            <EyeOff className="w-4 h-4 text-amber-400" />
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
            <div className="text-xl sm:text-2xl font-bold text-amber-400 font-mono">{draftCount}</div>
            <p className="text-[11px] text-muted-foreground mt-0.5">Not shown publicly</p>
          </CardContent>
        </Card>
      </div>

      {/* Search Bar */}
      <div className="relative w-full">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          placeholder="Search blogs by title, URL slug, or summary..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="bg-card border border-border rounded-lg pl-9 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-accent w-full"
        />
      </div>

      {/* Blogs List */}
      <Card className="bg-card border-border shadow-xl">
        <CardHeader className="p-4 sm:p-6 border-b border-border flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-white text-lg sm:text-xl">Published &amp; Draft Articles</CardTitle>
            <p className="text-xs text-muted-foreground mt-1">
              Click &quot;+ New Blog Post&quot; to upload an article with a featured image.
            </p>
          </div>
          <Link
            href="/blogs"
            target="_blank"
            className="text-xs text-accent hover:underline inline-flex items-center gap-1 font-medium"
          >
            View Live Blogs <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-12 text-center text-muted-foreground flex items-center justify-center gap-2 text-sm">
              <Loader2 className="w-5 h-5 animate-spin text-accent" /> Loading articles...
            </div>
          ) : filteredBlogs.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground flex flex-col items-center">
              <FileText className="w-12 h-12 mb-3 opacity-20 text-accent" />
              <p className="text-sm font-medium text-foreground">No blog articles found</p>
              <p className="text-xs text-muted-foreground mt-1">Click &quot;+ New Blog Post&quot; to publish your first article.</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {filteredBlogs.map((blog) => (
                <div
                  key={blog.id}
                  className="p-4 sm:p-6 hover:bg-white/[0.01] transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-4 min-w-0 flex-1">
                    <div className="w-20 h-16 sm:w-24 sm:h-16 rounded-lg overflow-hidden bg-background border border-border shrink-0 flex items-center justify-center">
                      {blog.imageUrl ? (
                        <img src={blog.imageUrl} alt={blog.title} className="w-full h-full object-cover" />
                      ) : (
                        <ImageIcon className="w-5 h-5 text-muted-foreground opacity-40" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <h3 className="font-display font-bold text-white text-sm sm:text-base truncate max-w-xl">
                          {blog.title}
                        </h3>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                            blog.isPublished
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                              : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                          }`}
                        >
                          {blog.isPublished ? <CheckCircle2 className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                          {blog.isPublished ? 'Published' : 'Draft'}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2">{blog.excerpt}</p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5 text-[11px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-accent" /> {blog.date}
                        </span>
                        <span className="font-mono text-accent/80 truncate max-w-xs">/blogs/{blog.slug}</span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center flex-wrap gap-2 shrink-0">
                    {blog.isPublished && (
                      <Link
                        href={`/blogs/${blog.slug}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md border border-border text-xs text-muted-foreground hover:text-accent hover:border-accent transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> View
                      </Link>
                    )}

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleTogglePublished(blog)}
                      className={`h-8 text-xs font-semibold cursor-pointer ${
                        blog.isPublished
                          ? 'border-amber-500/30 text-amber-400 hover:bg-amber-500/10'
                          : 'border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10'
                      }`}
                    >
                      {blog.isPublished ? 'Unpublish' : 'Publish'}
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenEdit(blog)}
                      className="h-8 border-border text-xs gap-1 hover:border-accent hover:text-accent cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDelete(blog)}
                      className="h-8 px-2.5 border-red-500/30 text-red-400 hover:bg-red-500/10 text-xs cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create / Edit Blog Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="bg-card border-border w-[96vw] sm:max-w-3xl max-h-[92vh] overflow-y-auto p-4 sm:p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-white text-lg sm:text-xl font-display flex items-center gap-2">
              <FileText className="w-5 h-5 text-accent" />
              {editingId ? 'Edit Blog Article' : 'Publish New Blog Article'}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4 pt-2">
            {/* Title */}
            <div className="space-y-1.5">
              <label className="text-xs sm:text-sm font-medium text-foreground">Article Title *</label>
              <input
                type="text"
                required
                value={formData.title}
                onChange={(e) => {
                  const title = e.target.value;
                  setFormData((prev) => ({
                    ...prev,
                    title,
                    slug: autoSlug ? toSlug(title) : prev.slug,
                  }));
                }}
                className="w-full bg-background border border-border rounded-lg px-3.5 py-2.5 text-white text-sm focus:outline-none focus:border-accent"
                placeholder="e.g. Peptides for Recovery: A Complete Research Guide"
              />
            </div>

            {/* Slug & Date */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label className="text-xs sm:text-sm font-medium text-foreground">URL Slug *</label>
                <div className="flex items-center bg-background border border-border rounded-lg overflow-hidden focus-within:border-accent">
                  <span className="px-2.5 text-xs text-muted-foreground font-mono border-r border-border bg-white/[0.02] py-2.5">
                    /blogs/
                  </span>
                  <input
                    type="text"
                    required
                    value={formData.slug}
                    onChange={(e) => {
                      setAutoSlug(false);
                      setFormData({ ...formData, slug: toSlug(e.target.value) });
                    }}
                    className="flex-1 bg-transparent px-2.5 py-2 text-white font-mono text-xs focus:outline-none"
                    placeholder="peptides-for-recovery"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs sm:text-sm font-medium text-foreground">Publish Date</label>
                <input
                  type="text"
                  required
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  className="w-full bg-background border border-border rounded-lg px-3.5 py-2 text-white text-sm focus:outline-none focus:border-accent"
                  placeholder="December 28, 2026"
                />
              </div>
            </div>

            {/* Featured Image Upload */}
            <div className="space-y-2">
              <label className="text-xs sm:text-sm font-medium text-foreground block">Featured Image</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                <label className="flex flex-col items-center justify-center h-32 border-2 border-dashed border-border hover:border-accent/60 rounded-xl cursor-pointer bg-background/60 hover:bg-background transition-all p-3 text-center">
                  {imagePreview ? (
                    <div className="flex items-center gap-3 w-full h-full">
                      <img src={imagePreview} alt="Preview" className="h-full w-24 object-cover rounded-md border border-border" />
                      <div className="text-left text-xs space-y-1 min-w-0">
                        <p className="text-white font-medium truncate">{imageFile ? imageFile.name : 'Current Featured Image'}</p>
                        <span className="text-accent underline text-[11px]">Click to upload new image</span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-1.5">
                      <Upload className="w-5 h-5 text-accent" />
                      <span className="text-xs font-medium text-white">Upload Featured Image</span>
                      <span className="text-[10px] text-muted-foreground">JPG, PNG, or WebP</span>
                    </div>
                  )}
                  <input type="file" accept="image/*" className="hidden" onChange={handleImageFileChange} />
                </label>

                <div className="space-y-1.5">
                  <label className="text-[11px] text-muted-foreground">Or paste an image URL (optional)</label>
                  <input
                    type="text"
                    value={formData.imageUrl}
                    onChange={(e) => {
                      setFormData({ ...formData, imageUrl: e.target.value });
                      if (e.target.value.trim()) setImagePreview(e.target.value.trim());
                    }}
                    className="w-full bg-background border border-border rounded-lg px-3 py-2 text-white text-xs focus:outline-none focus:border-accent"
                    placeholder="https://... or /images/blogs/..."
                  />
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    Uploaded images are automatically stored and served at full resolution on your blog page and social previews.
                  </p>
                </div>
              </div>
            </div>

            {/* Excerpt */}
            <div className="space-y-1.5">
              <label className="text-xs sm:text-sm font-medium text-foreground">Short Excerpt / SEO Description *</label>
              <textarea
                required
                rows={2}
                value={formData.excerpt}
                onChange={(e) => setFormData({ ...formData, excerpt: e.target.value })}
                className="w-full bg-background border border-border rounded-lg px-3.5 py-2 text-white text-sm focus:outline-none focus:border-accent resize-none"
                placeholder="1–2 sentence summary shown on the Blogs page and Google search results..."
              />
            </div>

            {/* Content Editor with Formatting Toolbar & Live Preview */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs sm:text-sm font-medium text-foreground">Article Content *</label>
                <div className="flex items-center gap-1.5">
                  {!previewMode && (
                    <>
                      <button
                        type="button"
                        onClick={() => insertSnippet('## Section Heading')}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-background border border-border text-[11px] text-muted-foreground hover:text-accent hover:border-accent/40 cursor-pointer"
                        title="Insert Section Heading"
                      >
                        <Heading2 className="w-3.5 h-3.5" /> H2
                      </button>
                      <button
                        type="button"
                        onClick={() => insertSnippet('### Subheading')}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-background border border-border text-[11px] text-muted-foreground hover:text-accent hover:border-accent/40 cursor-pointer"
                        title="Insert Subheading"
                      >
                        <Heading3 className="w-3.5 h-3.5" /> H3
                      </button>
                      <button
                        type="button"
                        onClick={() => insertSnippet('* Bullet point item')}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-background border border-border text-[11px] text-muted-foreground hover:text-accent hover:border-accent/40 cursor-pointer"
                        title="Insert Bullet Point"
                      >
                        <List className="w-3.5 h-3.5" /> Bullet
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setPreviewMode(!previewMode)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-semibold cursor-pointer ${
                      previewMode
                        ? 'bg-accent text-white border-accent'
                        : 'bg-background border-border text-muted-foreground hover:text-white'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" /> {previewMode ? 'Back to Editor' : 'Live Preview'}
                  </button>
                </div>
              </div>

              {previewMode ? (
                <div className="bg-background border border-border rounded-xl p-5 min-h-[240px] max-h-[360px] overflow-y-auto">
                  {formData.content.trim() ? (
                    renderMarkdownPreview(formData.content)
                  ) : (
                    <p className="text-xs text-muted-foreground italic">Nothing written yet to preview.</p>
                  )}
                </div>
              ) : (
                <textarea
                  required
                  rows={10}
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  className="w-full bg-background border border-border rounded-lg px-3.5 py-3 text-white text-sm font-sans leading-relaxed focus:outline-none focus:border-accent"
                  placeholder={`Write your article here...\n\n## Section Heading\nRegular paragraph text goes here.\n\n### Subheading\n* Bullet point 1\n* Bullet point 2`}
                />
              )}
              <p className="text-[11px] text-muted-foreground">
                Formatting tip: Start a line with <code className="text-accent">## </code> for headings, <code className="text-accent">### </code> for subheadings, and <code className="text-accent">* </code> for bullet lists.
              </p>
            </div>

            {/* Publish Toggle */}
            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="blogIsPublished"
                checked={formData.isPublished}
                onChange={(e) => setFormData({ ...formData, isPublished: e.target.checked })}
                className="w-4 h-4 rounded text-accent bg-background border-border focus:ring-accent cursor-pointer"
              />
              <label htmlFor="blogIsPublished" className="text-xs sm:text-sm text-foreground font-medium cursor-pointer">
                Publish immediately on website (/blogs)
              </label>
            </div>

            {/* Submit Buttons */}
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)} className="border-border text-xs h-10">
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitting}
                className="bg-primary text-white hover:bg-primary/90 text-xs sm:text-sm h-10 px-6 cursor-pointer"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : null}
                {submitting ? 'Saving...' : editingId ? 'Save Changes' : 'Publish Blog Post'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
