const axios = require('axios');

const UNSPLASH_SEARCH_URL = 'https://api.unsplash.com/search/photos';

async function searchStockPhotos(query, perPage = 6) {
  const accessKey = process.env.UNSPLASH_ACCESS_KEY;
  if (!accessKey) {
    throw new Error('UNSPLASH_ACCESS_KEY is not configured');
  }

  const response = await axios.get(UNSPLASH_SEARCH_URL, {
    params: {
      query,
      orientation: 'landscape',
      per_page: perPage,
    },
    headers: {
      Authorization: `Client-ID ${accessKey}`,
      'Accept-Version': 'v1',
    },
    timeout: 6000,
  });

  const photos = Array.isArray(response.data?.results) ? response.data.results : [];

  return photos.map((photo) => ({
    id: photo.id,
    thumb: photo.urls?.small || photo.urls?.thumb,
    full: photo.urls?.regular || photo.urls?.full || photo.urls?.small,
    alt: photo.alt_description || photo.description || query,
    photographer: photo.user?.name ? `${photo.user.name} via Unsplash` : 'Unsplash Photographer',
  }));
}

module.exports = { searchStockPhotos };