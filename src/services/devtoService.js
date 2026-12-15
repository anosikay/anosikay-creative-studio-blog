const axios = require('axios');

const DEVTO_API_URL = 'https://dev.to/api/articles';

function mapArticles(articles = [], limit = 3) {
  return articles.slice(0, limit).map((item) => ({
    title: item.title,
    description: item.description || '',
    url: item.url,
    coverImage: item.cover_image || item.social_image || null,
    publishedDate: item.readable_publish_date || '',
    readingTime: item.reading_time_minutes || 1,
    author: item.user && item.user.name ? item.user.name : 'Dev.to Author',
    tags: Array.isArray(item.tag_list) ? item.tag_list : [],
  }));
}

async function fetchRelatedDevtoPosts(primaryTag = 'design', fallbackTag = 'webdev', limit = 3) {
  const tagsToTry = [primaryTag, fallbackTag].filter(Boolean);

  for (const tag of tagsToTry) {
    try {
      const response = await axios.get(DEVTO_API_URL, {
        params: {
          tag: tag.toLowerCase(),
          per_page: limit,
        },
        timeout: 5000,
      });

      if (Array.isArray(response.data) && response.data.length > 0) {
        return {
          articles: mapArticles(response.data, limit),
          error: null,
        };
      }
    } catch (err) {
      console.error(`Dev.to fetch failed for tag "${tag}":`, err.message);
    }
  }

  return {
    articles: [],
    error: "Related external reads aren't available for this topic right now.",
  };
}

module.exports = { fetchRelatedDevtoPosts };