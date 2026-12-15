const express = require('express');
const path = require('path');
const multer = require('multer');
const router = express.Router();
const pool = require('../config/db');
const { searchStockPhotos } = require('../services/photoService');
const {
  calculateReadingTime,
  generateExcerpt,
  formatDate,
} = require('../utils/postHelpers');

const studioPath = process.env.STUDIO_BASE_PATH || '/studio';

router.use((req, res, next) => {
  res.locals.studioPath = studioPath;
  next();
});

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../../public/uploads'));
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['.png', '.jpg', '.jpeg', '.webp'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowed.includes(ext)) {
      return cb(new Error('Only PNG, JPG, JPEG, and WEBP images are allowed.'));
    }
    cb(null, true);
  },
});

function getStudioSort(sortKey) {
  switch (sortKey) {
    case 'title_asc':
      return 'LOWER(p.title) ASC';
    case 'updated':
    default:
      return 'p.updated_at DESC';
  }
}

// Stock photo search endpoint for the editor
router.get('/api/photos', async (req, res) => {
  const q = (req.query.q || '').trim();
  if (!q) {
    return res.status(400).json({ error: 'Please enter a search keyword.' });
  }

  try {
    const photos = await searchStockPhotos(q, 6);
    return res.json({ photos });
  } catch (err) {
    console.error('Stock photo search failed:', err.message);
    return res.status(502).json({
      error: "Couldn't load stock photos right now. Check your connection or try another keyword—you can still upload your own image or paste a URL.",
    });
  }
});

// Inline image upload for rich-text editor (must come BEFORE the 404 fallback)
router.post('/api/upload-image', (req, res) => {
  upload.single('image')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Invalid image upload.' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'Please choose a valid PNG, JPG, JPEG, or WEBP image.' });
    }
    return res.json({
      url: `/uploads/${req.file.filename}`,
      filename: req.file.originalname,
    });
  });
});

// Live filter count endpoint for studio blogs button
router.get('/api/count', async (req, res) => {
  const status = ['all', 'published', 'draft'].includes(req.query.status)
    ? req.query.status
    : 'all';
  const category = (req.query.category || 'all').toLowerCase();

  try {
    const params = [];
    const conditions = [];

    if (status !== 'all') {
      params.push(status);
      conditions.push(`p.status = $${params.length}`);
    }

    if (category !== 'all') {
      params.push(category);
      conditions.push(`c.slug = $${params.length}`);
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const countRes = await pool.query(
      `SELECT COUNT(*)::int AS total
       FROM posts p
       JOIN categories c ON p.category_id = c.id
       ${whereSql}`,
      params
    );

    return res.json({ total: countRes.rows[0]?.total || 0 });
  } catch (err) {
    console.error('Studio count error:', err);
    return res.status(500).json({ error: 'Could not calculate count' });
  }
});

// Studio Overview
router.get('/', async (req, res) => {
  try {
    const countsResult = await pool.query(`
      SELECT
        COUNT(*)::int AS total_posts,
        COUNT(*) FILTER (WHERE status = 'published')::int AS published_posts,
        COUNT(*) FILTER (WHERE status = 'draft')::int AS draft_posts
      FROM posts
    `);

    const recentResult = await pool.query(`
      SELECT
        p.id,
        p.title,
        p.excerpt,
        p.content,
        p.status,
        p.reading_time,
        p.cover_image_url,
        p.created_at,
        p.updated_at,
        c.name AS category_name
      FROM posts p
      JOIN categories c ON p.category_id = c.id
      ORDER BY p.updated_at DESC
      LIMIT 4
    `);

    const metrics = countsResult.rows[0] || {
      total_posts: 0,
      published_posts: 0,
      draft_posts: 0,
    };

    const recentPosts = recentResult.rows.map((post) => ({
      ...post,
      displayExcerpt: post.excerpt || generateExcerpt(post.content, 110),
      formattedDate: formatDate(post.updated_at || post.created_at),
    }));

    res.render('studio/overview', {
      pageTitle: 'Studio Overview — Anosikay Creative Studio',
      activeNav: 'overview',
      metrics,
      recentPosts,
      toast: req.query.toast ? { type: 'info', message: req.query.toast } : null,
    });
  } catch (err) {
    console.error('Studio overview error:', err);
    res.status(500).render('studio/overview', {
      pageTitle: 'Studio Overview — Anosikay Creative Studio',
      activeNav: 'overview',
      metrics: { total_posts: 0, published_posts: 0, draft_posts: 0 },
      recentPosts: [],
      toast: { type: 'error', message: 'Could not load studio metrics right now.' },
    });
  }
});

// Studio Blogs Manager
router.get('/blogs', async (req, res) => {
  const status = ['all', 'published', 'draft'].includes(req.query.status)
    ? req.query.status
    : 'all';
  const category = (req.query.category || 'all').toLowerCase();
  const sort = req.query.sort || 'updated';
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const perPage = 9;
  const offset = (page - 1) * perPage;

  try {
    const categoriesRes = await pool.query(
      'SELECT id, name, slug FROM categories ORDER BY id ASC'
    );

    const params = [];
    const conditions = [];

    if (status !== 'all') {
      params.push(status);
      conditions.push(`p.status = $${params.length}`);
    }

    if (category !== 'all') {
      params.push(category);
      conditions.push(`c.slug = $${params.length}`);
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const orderBySql = getStudioSort(sort);

    const countRes = await pool.query(
      `SELECT COUNT(*)::int AS total
       FROM posts p
       JOIN categories c ON p.category_id = c.id
       ${whereSql}`,
      params
    );

    const totalMatching = countRes.rows[0].total;
    const totalPages = Math.max(1, Math.ceil(totalMatching / perPage));

    const postsParams = [...params, perPage, offset];
    const postsRes = await pool.query(
      `SELECT
         p.id,
         p.title,
         p.excerpt,
         p.content,
         p.status,
         p.reading_time,
         p.cover_image_url,
         p.created_at,
         p.updated_at,
         c.name AS category_name,
         c.slug AS category_slug
       FROM posts p
       JOIN categories c ON p.category_id = c.id
       ${whereSql}
       ORDER BY ${orderBySql}
       LIMIT $${postsParams.length - 1} OFFSET $${postsParams.length}`,
      postsParams
    );

    const posts = postsRes.rows.map((post) => ({
      ...post,
      displayExcerpt: post.excerpt || generateExcerpt(post.content, 115),
      formattedDate: formatDate(post.updated_at || post.created_at),
    }));

    res.render('studio/blogs', {
      pageTitle: 'Studio Blogs — Anosikay Creative Studio',
      activeNav: 'blogs',
      categories: categoriesRes.rows,
      posts,
      status,
      selectedCategory: category,
      sort,
      page,
      totalPages,
      totalMatching,
      toast: req.query.toast ? { type: 'info', message: req.query.toast } : null,
    });
  } catch (err) {
    console.error('Studio blogs error:', err);
    res.status(500).render('studio/blogs', {
      pageTitle: 'Studio Blogs — Anosikay Creative Studio',
      activeNav: 'blogs',
      categories: [],
      posts: [],
      status,
      selectedCategory: category,
      sort,
      page: 1,
      totalPages: 1,
      totalMatching: 0,
      toast: { type: 'error', message: 'Failed to load studio posts.' },
    });
  }
});

// Create Post Form
router.get('/posts/new', async (req, res) => {
  try {
    const categoriesRes = await pool.query(
      'SELECT id, name, slug FROM categories ORDER BY id ASC'
    );
    res.render('studio/editor', {
      pageTitle: 'Create New Post — Anosikay Creative Studio',
      activeNav: 'blogs',
      mode: 'create',
      categories: categoriesRes.rows,
      post: null,
      errorMessage: null,
    });
  } catch (err) {
    console.error('Error opening create editor:', err);
    res.status(500).send('Unable to load editor');
  }
});

// Create Post Submit
router.post('/posts', upload.single('coverFile'), async (req, res) => {
  const {
    title,
    excerpt,
    content,
    category_id,
    action_type,
    selected_photo_url,
    selected_photo_credit,
  } = req.body;

  const trimmedTitle = (title || '').trim();
  const trimmedContent = (content || '').trim();
  const status = action_type === 'publish' ? 'published' : 'draft';

  try {
    const categoriesRes = await pool.query(
      'SELECT id, name, slug FROM categories ORDER BY id ASC'
    );

    if (!trimmedTitle || !trimmedContent || !category_id) {
      return res.status(400).render('studio/editor', {
        pageTitle: 'Create New Post — Anosikay Creative Studio',
        activeNav: 'blogs',
        mode: 'create',
        categories: categoriesRes.rows,
        post: {
          title: trimmedTitle,
          excerpt,
          content: trimmedContent,
          category_id: Number(category_id) || null,
          cover_image_url: selected_photo_url || '',
        },
        errorMessage: "We couldn't save your post just yet. Double-check that your title and body aren't empty, then try again—your text is still right here.",
      });
    }

    let coverImageUrl = null;
    let coverSource = 'none';
    let coverCredit = null;

    if (req.file) {
      coverImageUrl = `/uploads/${req.file.filename}`;
      coverSource = 'upload';
    } else if (selected_photo_url) {
      coverImageUrl = selected_photo_url.trim();
      coverSource = 'api';
      coverCredit = (selected_photo_credit || '').trim() || null;
    }

    const readingTime = calculateReadingTime(trimmedContent);
    const finalExcerpt = (excerpt || '').trim() || generateExcerpt(trimmedContent, 150);
    const publishedAt = status === 'published' ? new Date() : null;

    await pool.query(
      `INSERT INTO posts (
         title, excerpt, content, category_id, status, reading_time,
         cover_image_url, cover_source, cover_credit, published_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        trimmedTitle,
        finalExcerpt,
        trimmedContent,
        Number(category_id),
        status,
        readingTime,
        coverImageUrl,
        coverSource,
        coverCredit,
        publishedAt,
      ]
    );

    const toastMessage =
      status === 'published'
        ? 'Live on the Anosikay Creative Studio journal.'
        : 'Draft saved to your studio desk.';

    res.redirect(
      `${studioPath}/blogs?toast=${encodeURIComponent(toastMessage)}`
    );
  } catch (err) {
    console.error('Create post error:', err);
    res.status(500).send('Error saving post');
  }
});

// Single Post in Studio
router.get('/posts/:id', async (req, res) => {
  const postId = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(postId) || postId <= 0) {
    return res.status(404).render('studio/404', {
      pageTitle: '404 — Studio',
      activeNav: 'blogs',
    });
  }

  try {
    const postRes = await pool.query(
      `SELECT p.*, c.name AS category_name
       FROM posts p
       JOIN categories c ON p.category_id = c.id
       WHERE p.id = $1`,
      [postId]
    );

    if (postRes.rows.length === 0) {
      return res.status(404).render('studio/404', {
        pageTitle: '404 — Studio',
        activeNav: 'blogs',
      });
    }

    const nextRes = await pool.query(
      `SELECT p.id, p.title, p.excerpt, p.content, p.status, p.reading_time, p.cover_image_url, p.updated_at, c.name AS category_name
       FROM posts p
       JOIN categories c ON p.category_id = c.id
       WHERE p.id <> $1
       ORDER BY p.updated_at DESC
       LIMIT 2`,
      [postId]
    );

    const post = {
      ...postRes.rows[0],
      formattedDate: formatDate(postRes.rows[0].published_at || postRes.rows[0].created_at),
    };

    const nextReads = nextRes.rows.map((item) => ({
      ...item,
      displayExcerpt: item.excerpt || generateExcerpt(item.content, 100),
      formattedDate: formatDate(item.updated_at),
    }));

    res.render('studio/post', {
      pageTitle: `${post.title} — Studio`,
      activeNav: 'blogs',
      post,
      nextReads,
      toast: req.query.toast ? { type: 'info', message: req.query.toast } : null,
    });
  } catch (err) {
    console.error('Studio single post error:', err);
    res.status(500).render('studio/404', {
      pageTitle: '404 — Studio',
      activeNav: 'blogs',
    });
  }
});

// Edit Post Form
router.get('/posts/:id/edit', async (req, res) => {
  const postId = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(postId) || postId <= 0) {
    return res.status(404).render('studio/404', {
      pageTitle: '404 — Studio',
      activeNav: 'blogs',
    });
  }

  try {
    const [postRes, categoriesRes] = await Promise.all([
      pool.query('SELECT * FROM posts WHERE id = $1', [postId]),
      pool.query('SELECT id, name, slug FROM categories ORDER BY id ASC'),
    ]);

    if (postRes.rows.length === 0) {
      return res.status(404).render('studio/404', {
        pageTitle: '404 — Studio',
        activeNav: 'blogs',
      });
    }

    res.render('studio/editor', {
      pageTitle: `Edit: ${postRes.rows[0].title} — Studio`,
      activeNav: 'blogs',
      mode: 'edit',
      categories: categoriesRes.rows,
      post: postRes.rows[0],
      errorMessage: null,
    });
  } catch (err) {
    console.error('Edit form error:', err);
    res.status(500).send('Unable to open edit form');
  }
});

// Update Post Submit
router.post('/posts/:id/edit', upload.single('coverFile'), async (req, res) => {
  const postId = Number.parseInt(req.params.id, 10);
  const {
    title,
    excerpt,
    content,
    category_id,
    action_type,
    selected_photo_url,
    selected_photo_credit,
  } = req.body;

  const trimmedTitle = (title || '').trim();
  const trimmedContent = (content || '').trim();

  try {
    const existingRes = await pool.query('SELECT * FROM posts WHERE id = $1', [postId]);
    if (existingRes.rows.length === 0) {
      return res.status(404).render('studio/404', {
        pageTitle: '404 — Studio',
        activeNav: 'blogs',
      });
    }

    const existing = existingRes.rows[0];
    const nextStatus =
      action_type === 'publish'
        ? 'published'
        : action_type === 'draft'
        ? 'draft'
        : existing.status;

    let coverImageUrl = existing.cover_image_url;
    let coverSource = existing.cover_source;
    let coverCredit = existing.cover_credit;

    if (req.file) {
      coverImageUrl = `/uploads/${req.file.filename}`;
      coverSource = 'upload';
      coverCredit = null;
    } else if (selected_photo_url) {
      coverImageUrl = selected_photo_url.trim();
      coverSource = 'api';
      coverCredit = (selected_photo_credit || '').trim() || existing.cover_credit;
    }

    const readingTime = calculateReadingTime(trimmedContent);
    const finalExcerpt = (excerpt || '').trim() || generateExcerpt(trimmedContent, 150);
    const publishedAt =
      nextStatus === 'published' ? existing.published_at || new Date() : existing.published_at;

    await pool.query(
      `UPDATE posts
       SET title = $1,
           excerpt = $2,
           content = $3,
           category_id = $4,
           status = $5,
           reading_time = $6,
           cover_image_url = $7,
           cover_source = $8,
           cover_credit = $9,
           published_at = $10,
           updated_at = NOW()
       WHERE id = $11`,
      [
        trimmedTitle,
        finalExcerpt,
        trimmedContent,
        Number(category_id),
        nextStatus,
        readingTime,
        coverImageUrl,
        coverSource,
        coverCredit,
        publishedAt,
        postId,
      ]
    );

    const toastMessage =
      nextStatus === 'published'
        ? 'Live on the Anosikay Creative Studio journal.'
        : 'Draft saved to your studio desk.';

    res.redirect(
      `${studioPath}/posts/${postId}?toast=${encodeURIComponent(toastMessage)}`
    );
  } catch (err) {
    console.error('Update post error:', err);
    res.status(500).send('Error updating post');
  }
});

// Publish / Unpublish Toggle
router.post('/posts/:id/status', async (req, res) => {
  const postId = Number.parseInt(req.params.id, 10);
  try {
    const resPost = await pool.query('SELECT status, published_at FROM posts WHERE id = $1', [postId]);
    if (resPost.rows.length === 0) {
      return res.status(404).render('studio/404', {
        pageTitle: '404 — Studio',
        activeNav: 'blogs',
      });
    }

    const current = resPost.rows[0];
    const nextStatus = current.status === 'published' ? 'draft' : 'published';
    const nextPublishedAt =
      nextStatus === 'published' ? current.published_at || new Date() : current.published_at;

    await pool.query(
      `UPDATE posts
       SET status = $1, published_at = $2, updated_at = NOW()
       WHERE id = $3`,
      [nextStatus, nextPublishedAt, postId]
    );

    const toastMessage =
      nextStatus === 'published'
        ? 'Live on the Anosikay Creative Studio journal.'
        : 'Moved back to drafts and hidden from readers.';

    res.redirect(
      `${studioPath}/posts/${postId}?toast=${encodeURIComponent(toastMessage)}`
    );
  } catch (err) {
    console.error('Status toggle error:', err);
    res.status(500).send('Could not update post status');
  }
});

// Delete Post
router.post('/posts/:id/delete', async (req, res) => {
  const postId = Number.parseInt(req.params.id, 10);
  try {
    await pool.query('DELETE FROM posts WHERE id = $1', [postId]);
    res.redirect(
      `${studioPath}/blogs?toast=${encodeURIComponent('Post permanently removed.')}`
    );
  } catch (err) {
    console.error('Delete post error:', err);
    res.status(500).send('Could not delete post');
  }
});

// Studio 404 fallback
router.use((req, res) => {
  res.status(404).render('studio/404', {
    pageTitle: '404 — Studio',
    activeNav: 'blogs',
  });
});

module.exports = router;