const express = require('express');
const path = require('path');
require('dotenv').config();

const publicRoutes = require('./src/routes/publicRoutes');

const app = express();
const PORT = process.env.PORT || 3000;
const studioPath = process.env.STUDIO_BASE_PATH || '/studio';
const studioRoutes = require('./src/routes/studioRoutes');

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.locals.studioPath = studioPath;

app.use('/', publicRoutes);

app.use(studioPath, studioRoutes);

// Reader 404 fallback
app.use((req, res) => {
  res.status(404).render('reader/404', {
    pageTitle: '404 — Anosikay Creative Studio',
  });
});

app.listen(PORT, () => {
  console.log(`Anosikay Creative Studio running on http://localhost:${PORT}`);
});