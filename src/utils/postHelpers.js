function stripHtml(html = '') {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function calculateReadingTime(htmlContent = '', wordsPerMinute = 200) {
  const plainText = stripHtml(htmlContent);
  if (!plainText) return 1;
  const wordCount = plainText.split(' ').length;
  return Math.max(1, Math.ceil(wordCount / wordsPerMinute));
}

function generateExcerpt(htmlContent = '', maxLength = 150) {
  const plainText = stripHtml(htmlContent);
  if (!plainText) return '';
  if (plainText.length <= maxLength) return plainText;
  return plainText.slice(0, maxLength).trimEnd() + '...';
}

function formatDate(dateInput) {
  if (!dateInput) return '';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

module.exports = {
  stripHtml,
  calculateReadingTime,
  generateExcerpt,
  formatDate,
};