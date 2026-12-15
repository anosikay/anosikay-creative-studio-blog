# Anosikay Creative Studio Blog

A full-stack journal and studio publishing workspace built with **Node.js**, **Express**, **EJS**, and **PostgreSQL**, pairing a public reader experience with an editorial studio dashboard.

## Features

### Public Reader Experience
- **Editorial Home Feed (`/`)**: Greeting header, pinned featured story, *Recently Posted* row, live result-count preview (`/api/count`), category filtering, sorting (`Newest First`, `Oldest First`, `Title (A–Z)`), smooth scroll to the catalog section on filter/sort loads, and empty-state handling for both zero-match filters and brand-new/empty databases.
- **Single Post View (`/post/:id`)**: Full article rendering alongside internal *Next Reads* and external *Related external reads* fetched from the Dev.to public API.
- **Custom 404 Page**: Friendly fallback page with a quick return link to the journal.

### Studio Workspace
- **Studio Overview (`/studio`)**: Post count metrics (Total, Published, Unpublished/Draft), quick-start writing card, recent posts, and zero-post onboarding state.
- **Blogs Manager (`/studio/blogs`)**: Filter by status (`All`, `Published`, `Draft`) and category, live filter count preview (`/studio/api/count`), sort options, pagination, and empty-state guidance.
- **Rich-Text Post Editor (`/studio/posts/new` & `/studio/posts/:id/edit`)**: `contenteditable` editor with formatting/block controls, inline popovers for links, embeds, and images (device upload via `/studio/api/upload-image` or external URL), cover image selection via stock photo search (`/studio/api/photos`) or local file upload (`multer`), character counter, and *Save as Draft* / *Publish Blog Now* actions.
- **Studio Post Detail & Delete Modal (`/studio/posts/:id`)**: Publish/unpublish toggle, edit link, next-read suggestions, and a delete confirmation modal.

## Tech Stack
- **Backend**: Node.js, Express, Multer, Axios, `dotenv`
- **Templating & Frontend**: EJS, Vanilla JavaScript, CSS
- **Database**: PostgreSQL (`pg`)
- **External APIs**: Stock photo search API (`PEXELS_API_KEY` / `UNSPLASH_ACCESS_KEY`) and Dev.to Articles API

## Project Structure

```text
├── docs/
│   └── erd.png                  # Database ERD diagram
├── public/
│   ├── css/
│   │   └── styles.css
│   ├── images/
│   └── uploads/                 # Local uploaded files (gitignored)
├── src/
│   ├── config/
│   │   └── db.js
│   ├── routes/
│   │   ├── readerRoutes.js
│   │   └── studioRoutes.js
│   ├── services/
│   │   ├── devtoService.js
│   │   └── photoService.js
│   └── utils/
│       └── postHelpers.js
├── views/
│   ├── partials/
│   ├── reader/
│   └── studio/
├── .env.example
├── .gitignore
├── index.js
├── package.json
├── README.md
└── schema.sql

1. Clone the repository and install dependencies

git clone https://github.com/anosikay/anosikay-creative-studio-blog
cd <your-project-folder>
npm install

2. Configure environment variables
Create a .env file in the project root:

PORT=3000
DATABASE_URL=postgresql://postgres:your_password@localhost:5432/anosikay_studio
UNSPLASH_ACCESS_KEY=your_unsplash_api_key_here
STUDIO_BASE_PATH=/studio

3. Create the database and apply schema.sql

createdb anosikay_studio
psql -d anosikay_studio -f schema.sql

4. Run the server

npm start
Open http://localhost:3000 for the reader feed and http://localhost:3000/studio for the studio workspace.
