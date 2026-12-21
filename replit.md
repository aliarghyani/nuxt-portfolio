# Nuxt UI Portfolio - Replit Configuration

## Overview

This page records the legacy Replit setup. Active use and current runtime compatibility are unverified. Use [Local and Cloud verification](docs/deployment-guide.md#local-and-cloud-verification) for the current toolchain and release checks.

The checked-in [Replit configuration](.replit) declares Node 18/20 modules and installs with npm, outside the pnpm lockfile workflow. The repository pins Node `22.14.0` and pnpm `9.12.1`. Its static deployment invokes `npm run generate`, whose script also requires pnpm. That output serves content pages. On-demand résumé PDFs and GitHub activity require the Nitro server. Confirm active Replit use before updating the configuration.

## Project Information

- **Framework**: Nuxt 4 (Vue 3 + Vite)
- **UI Library**: Nuxt UI 4
- **Styling**: Tailwind CSS 4
- **Language**: TypeScript
- **i18n**: English & Persian with automatic RTL switching
- **Package Manager**: pnpm in the current repository workflow

## Recent Changes (November 24, 2025)

- Upgraded Node.js from 18 to 20 (required by Nuxt 4 and its dependencies)
- Configured Nuxt dev server to run on port 5000 with host 0.0.0.0 for Replit compatibility
- Configured Nitro dev proxy to bind to 0.0.0.0
- Set up workflow for automatic dev server startup
- Configured deployment for static site generation (SSG) with build command and output directory
- Removed obsolete experimental content configuration options
- Fixed LSP errors in nuxt.config.ts

## Project Structure

```
app/                    # Source directory (srcDir)
  ├── app.vue           # Root component
  ├── app.config.ts     # Nuxt UI theme tokens
  ├── components/       # Auto-imported components
  ├── composables/      # Auto-imported composables
  ├── data/             # Static content (EN/FA)
  ├── layouts/          # Layout components
  ├── pages/            # File-based routing
  └── assets/css/       # Tailwind & global styles

server/                 # Server-side code
  └── api/              # API endpoints

content/                # Nuxt Content markdown files (blog posts)

public/                 # Static assets
  ├── favicon/
  ├── fonts/            # Local fonts (Roobert, Vazirmatn)
  └── img/              # Images
```

## Replit-Specific Configuration

## Local Development

For local desktop development, use the standard dev command:

```bash
pnpm install --frozen-lockfile
pnpm dev
```

The local server runs at:

```text
http://127.0.0.1:3000/
```

`pnpm dev:local` is also available as an explicit local alias. Replit still uses `npm run dev:replit` and remains on port `5000`.

### Dev Server

- **Port**: 5000 (required for Replit webview)
- **Host**: 0.0.0.0 (allows external connections)
- **HMR**: Configured to use clientPort 5000

### Environment Variables

See the [deployment guide](docs/deployment-guide.md#environment-variables) for current environment variables and canonical site configuration.

## Features

- Bilingual content (English/Persian)
- Dark mode by default
- Responsive design
- Blog with markdown content
- Optimized images
- SEO-friendly (sitemap, RSS feeds)
- View transitions API support

## Development Notes

- Dependencies are auto-installed via npm on Replit
- The dev server automatically restarts when files change
- Content is served from the `content/` directory for blog posts
- Translations are in `i18n/locales/` directory
