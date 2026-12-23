# Proposal

## Why

The project directory is empty apart from a DynamoDB data model sketch (`dynamo-db-structure.md`). We need a working Next.js foundation that reads and writes that DynamoDB table, with two public pages (a home page and a sticky-note message board visitors can post to) and a minimal admin area, so content features can be built on top of it.

## What Changes

- Scaffold a new Next.js (App Router, TypeScript) application at the repository root.
- Add a server-side DynamoDB data layer that models the two record types from `dynamo-db-structure.md` in a single table:
  - `message:<uuid>` items: `id`, `name`, `division`, `content` (markdown), optional `media_url`.
  - `admin:settings` item: `page_title`, `logo_url`, `hero_image_url`, `introduction` (markdown), `footer_text`.
- Add a shared public layout: a header with the site title (from `admin:settings.page_title`), optional logo, and navigation links to both public pages, plus a footer showing `footer_text`.
- Add a public **Home** page (`/`) showing the title, the hero image (`hero_image_url`), and the introduction.
- Add a public **Messages** page (`/messages`) that shows all messages as sticky notes, with a "Post a message" call-to-action that opens a pop-up form. Visitors can post a new note (name, division, content, optional image URL) without logging in, and it appears immediately.
- Make all public UI mobile-first and responsive, with a white "white angel" elegant theme: near-white surfaces, serif headings, a champagne-gold accent, and soft shadows.
- Add an admin page (`/admin`) guarded by a hardcoded password (`123456`). Once unlocked, the admin can edit the site settings, including the page title shown in the public header and the hero image.
- Add Node-runnable scripts that create the DynamoDB table (if missing) and seed it with a default `admin:settings` item and sample messages.
- Add environment configuration (`.env` / `.env.example`) for AWS region, credentials, table name, and an optional endpoint for DynamoDB Local.

## Capabilities

### New Capabilities
- `site-settings`: Storage, retrieval, and update of the single site-settings record (title, logo, hero image, introduction, footer) that drives the public layout and home page.
- `public-site`: The shared public layout (header with navigation, footer), the Home page, and responsive/mobile-first behavior of public pages.
- `message-board`: The Messages page: displaying messages as sticky notes and letting visitors post new ones through a pop-up form.
- `admin-auth`: Password gate that protects the admin area and its write operations.
- `data-seeding`: Node scripts that provision the DynamoDB table and populate it with initial data.

### Modified Capabilities
<!-- None: no existing specs in this project. -->

## Impact

- **New code**: entire Next.js app (`app/`, `lib/`, `components/`, `scripts/`, config files, `package.json`).
- **Dependencies**: `next`, `react`, `react-dom`, `@aws-sdk/client-dynamodb`, `@aws-sdk/lib-dynamodb`, a markdown renderer, `dotenv` (for scripts), TypeScript tooling.
- **External systems**: an AWS DynamoDB table (or DynamoDB Local) reachable with the configured credentials.
- **Look & feel**: a white, "white angel" elegant theme (near-white surfaces, serif headings, champagne-gold accent) across public pages.
- **Security**: the admin password is hardcoded by request, so this setup is for scaffolding and development only. Anonymous posting is open without moderation, so spam is mitigated only by validation and a honeypot field.
- **Out of scope**: editing, deleting, or moderating messages; file uploads (media is an image URL only); rate limiting; user accounts; deployment setup.
