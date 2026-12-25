# caesar.is-a.dev

Minimal monochrome monospace bento portfolio built with Astro.

## Features

- Widened `1120px` 12-column monochrome bento layout with floating topbar, section focus highlights, and light/dark theme toggle
- Bilingual English and Bahasa Indonesia routes (`/` and `/id/`)
- Full-screen animated monochrome ASCII canvas backdrop powered by 5 curated, lazy-loaded [ascii.rest](https://ascii.rest) scenes (`night coast`, `tokyo rain`, `aurora fjord`, `desert night`, `snow train`) with fast cross-fades, touch ripples on mobile, and custom ASCII cursor on desktop
- In-page CV preview modal plus ATS-friendly single-page A4 vector PDFs in both English (`/cv`) and Bahasa Indonesia (`/id/cv`)
- Quick-jump palette (`/` or `Ctrl+K`) and keyboard shortcuts (`j`/`k`, `n`, `t`, `b`)
- Automated daily GitHub snapshot sync via GitHub Actions (contributions, languages, stars, and repos)
- Custom `404` page, JSON-LD `Person` schema, `site.webmanifest`, sitemap, and static OpenGraph image generator

## Commands

| Command | Action |
| :--- | :--- |
| `npm install` | Install dependencies |
| `npm run dev` | Start local dev server |
| `npm run build` | Build production static site to `./dist/` |
| `npm run check` | Run Astro and TypeScript checks |
| `npm run sync:github` | Refresh `src/data/github.json` from GitHub |
| `npm run og` | Regenerate `public/og.png` |
| `npm run cv` | Regenerate English and Bahasa Indonesia CV PDFs from `./dist/` |
