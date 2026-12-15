const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { fetchRelatedDevtoPosts } = require('../services/devtoService');
const { generateExcerpt, formatDate } = require('../utils/postHelpers');

function getSortOrder(sortKey) {
  switch (sortKey) {
    case 'oldest':
      return 'COALESCE(p.published_at, p.created_at) ASC';
    case 'title_asc':
      return 'LOWER(p.title) ASC';
    case 'newest':
    default:
      return 'COALESCE(p.published_at, p.created_at) DESC';
  }
}

// Live filter count endpoint for reader home page button
router.get('/api/count', async (req, res) => {
  const category = (req.query.category || 'all').toLowerCase();

  try {
    const params = ['published'];
    let whereSql = 'WHERE p.status = $1';

    if (category !== 'all') {
      params.push(category);
      whereSql += ` AND c.slug = $${params.length}`;
    }

    const countRes = await pool.query(
      `SELECT COUNT(*)::int AS total
       FROM posts p
       JOIN categories c ON p.category_id = c.id
       ${whereSql}`,
      params
    );

    return res.json({ total: countRes.rows[0]?.total || 0 });
  } catch (err) {
    console.error('Reader count error:', err);
    return res.status(500).json({ error: 'Could not calculate count' });
  }
});

router.get('/', async (req, res) => {
  const selectedCategory = (req.query.category || 'all').toLowerCase();
  const sort = req.query.sort || 'newest';
  const hasFilterQuery =
    Boolean(req.query.category && req.query.category.toLowerCase() !== 'all') ||
    Boolean(req.query.sort);

  try {
    const categoriesResult = await pool.query(
      'SELECT id, name, slug, devto_tag FROM categories ORDER BY id ASC'
    );

    // Unfiltered published posts for Hero + Recently Posted
    const allPublishedResult = await pool.query(
      `SELECT
         p.id,
         p.title,
         p.excerpt,
         p.content,
         p.reading_time,
         p.cover_image_url,
         p.cover_credit,
         p.created_at,
         p.published_at,
         c.name AS category_name,
         c.slug AS category_slug
       FROM posts p
       JOIN categories c ON p.category_id = c.id
       WHERE p.status = 'published'
       ORDER BY COALESCE(p.published_at, p.created_at) DESC`
    );

    const allPublished = allPublishedResult.rows.map((post) => ({
      ...post,
      displayExcerpt: post.excerpt || generateExcerpt(post.content, 140),
      formattedDate: formatDate(post.published_at || post.created_at),
    }));

    const totalPublished = allPublished.length;
    const featuredPost = totalPublished > 0 ? allPublished[0] : null;
    const recentPosts = totalPublished > 1 ? allPublished.slice(1, 5) : [];

    // Filtered + sorted posts only for the bottom Filter section
    const filterParams = ['published'];
    let filterWhere = 'WHERE p.status = $1';

    if (selectedCategory && selectedCategory !== 'all') {
      filterParams.push(selectedCategory);
      filterWhere += ` AND c.slug = $${filterParams.length}`;
    }

    const orderBy = getSortOrder(sort);
    const filteredResult = await pool.query(
      `SELECT
         p.id,
         p.title,
         p.excerpt,
         p.content,
         p.reading_time,
         p.cover_image_url,
         p.cover_credit,
         p.created_at,
         p.published_at,
         c.name AS category_name,
         c.slug AS category_slug
       FROM posts p
       JOIN categories c ON p.category_id = c.id
       ${filterWhere}
       ORDER BY ${orderBy}`,
      filterParams
    );

    const filteredPosts = filteredResult.rows.map((post) => ({
      ...post,
      displayExcerpt: post.excerpt || generateExcerpt(post.content, 140),
      formattedDate: formatDate(post.published_at || post.created_at),
    }));

    res.render('reader/index', {
      pageTitle: 'Anosikay Creative Studio — Journal',
      categories: categoriesResult.rows,
      selectedCategory,
      sort,
      totalPublished,
      featuredPost,
      recentPosts,
      filteredPosts,
      hasFilterQuery,
      errorMessage: null,
    });
  } catch (err) {
    console.error('Error loading reader feed:', err);
    res.status(500).render('reader/index', {
      pageTitle: 'Anosikay Creative Studio — Journal',
      categories: [],
      selectedCategory,
      sort,
      totalPublished: 0,
      featuredPost: null,
      recentPosts: [],
      filteredPosts: [],
      hasFilterQuery: false,
      errorMessage: 'Unable to load journal posts right now. Please refresh and try again.',
    });
  }
});

router.get('/post/:id', async (req, res) => {
  const postId = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(postId) || postId <= 0) {
    return res.status(404).render('reader/404', {
      pageTitle: '404 — Anosikay Creative Studio',
    });
  }

  try {
    const postResult = await pool.query(
      `SELECT
         p.id,
         p.title,
         p.excerpt,
         p.content,
         p.reading_time,
         p.cover_image_url,
         p.cover_credit,
         p.created_at,
         p.published_at,
         c.id AS category_id,
         c.name AS category_name,
         c.slug AS category_slug,
         c.devto_tag
       FROM posts p
       JOIN categories c ON p.category_id = c.id
       WHERE p.id = $1 AND p.status = 'published'`,
      [postId]
    );

    if (postResult.rows.length === 0) {
      return res.status(404).render('reader/404', {
        pageTitle: '404 — Anosikay Creative Studio',
      });
    }

    const post = {
      ...postResult.rows[0],
      formattedDate: formatDate(postResult.rows[0].published_at || postResult.rows[0].created_at),
    };

    const nextReadsResult = await pool.query(
      `SELECT
         p.id,
         p.title,
         p.excerpt,
         p.content,
         p.reading_time,
         p.cover_image_url,
         p.created_at,
         p.published_at,
         c.name AS category_name
       FROM posts p
       JOIN categories c ON p.category_id = c.id
       WHERE p.status = 'published' AND p.id <> $1
       ORDER BY COALESCE(p.published_at, p.created_at) DESC
       LIMIT 3`,
      [postId]
    );

    const nextReads = nextReadsResult.rows.map((item) => ({
      ...item,
      displayExcerpt: item.excerpt || generateExcerpt(item.content, 110),
      formattedDate: formatDate(item.published_at || item.created_at),
    }));

    const devtoResult = await fetchRelatedDevtoPosts(post.devto_tag, 'design', 3);

    res.render('reader/post', {
      pageTitle: `${post.title} — Anosikay Creative Studio`,
      post,
      nextReads,
      relatedExternal: devtoResult.articles,
      externalError: devtoResult.error,
    });
  } catch (err) {
    console.error('Error loading single post:', err);
    res.status(500).render('reader/404', {
      pageTitle: '404 — Anosikay Creative Studio',
    });
  }
});

module.exports = router;