# Design

## Context

Greenfield: the repository holds only `openspec/`, an empty `.env`, and `dynamo-db-structure.md`, which describes two item kinds keyed by a string (`message:<uuid>` and `admin:settings`, the latter now including `hero_image_url`). Node v26 / npm 11 are available locally. Requirements are in `specs/` (site-settings, public-site, message-board, admin-auth, data-seeding); motivation is in proposal.md.

## Goals / Non-Goals

**Goals:**
- A minimal, readable Next.js App Router + TypeScript codebase that runs against either AWS DynamoDB or DynamoDB Local with only env changes.
- All DynamoDB access happens server-side (Server Components / Server Actions); no AWS credentials reach the browser.
- Mobile-first responsive public UI with no CSS framework.
- One command each to create the table and seed it.

**Non-Goals:**
- Editing, deleting, or moderating messages; pagination; file uploads.
- Production-grade auth or abuse protection (rate limiting, CAPTCHA, multiple admins).
- Infrastructure-as-code or deployment config.

## Decisions

### 1. Hand-written scaffold instead of `create-next-app`
`create-next-app` refuses or prompts in a non-empty directory (`openspec/`, `.env`, the md file are present). Writing `package.json`, `tsconfig.json`, `next.config.ts`, `app/` by hand gives a deterministic, minimal result. Use the current stable `next`, `react`, `react-dom`, `typescript`, `@types/*`.
*Alternative*: scaffold in a temp dir and copy over: workable, but drags in boilerplate we would delete.

### 2. Single table, simple partition key `pk`
Table (default name `trang-at-hust`, from `DYNAMODB_TABLE`) with one string partition key `pk`, no sort key, `PAY_PER_REQUEST` billing. Items:
- `pk = "admin:settings"`: `page_title`, `logo_url`, `hero_image_url`, `introduction`, `footer_text`, `updated_at`.
- `pk = "message:<uuid>"`: `id`, `name`, `division`, `content`, optional `media_url`, `created_at` (ISO string).

The md's `key` maps to `pk`. Settings use `GetItem`. Messages use a `Scan` with `FilterExpression begins_with(pk, "message:")`, sorted by `created_at` descending in code. New messages use `PutItem` with `ConditionExpression attribute_not_exists(pk)` to guard against UUID collision.
*Alternative*: `pk`/`sk` composite (`MESSAGE#`/`<uuid>`) to allow `Query` for messages. This is more scalable but departs from the documented key format. Scan is fine at scaffold scale, and the risk is noted below.

### 3. Server-side data layer in `lib/`
- `lib/dynamo.ts`: builds a singleton `DynamoDBDocumentClient` (`@aws-sdk/lib-dynamodb`) from env: `AWS_REGION`, `DYNAMODB_TABLE`, optional `DYNAMODB_ENDPOINT` (for Local), plus the standard AWS credential chain. Marked `import "server-only"`.
- `lib/models/settings.ts`: `Settings` type, `DEFAULT_SETTINGS`, `getSettings()` (falls back to defaults on missing item), `saveSettings(input)`.
- `lib/models/messages.ts`: `Message` type, `listMessages()`, `createMessage(input)` (generates `crypto.randomUUID()` and `created_at`; ignores any client id).
- `lib/validation.ts` (no `server-only`, importable by client components): pure `validateSettings` and `validateMessage` returning `{ ok, data } | { ok: false, fieldErrors }`. Limits: name/division ≤ 80, content ≤ 2000, `media_url` must parse via `new URL()` with protocol `http:`/`https:`. The server always re-validates; the client uses the same function for instant feedback plus native `required`/`maxLength` attributes.

### 4. Routes and layouts
```
app/
  layout.tsx              html shell, globals.css, viewport meta
  (public)/
    layout.tsx            reads settings once → <SiteHeader> + {children} + <SiteFooter>
    page.tsx              Home  (/)
    messages/
      page.tsx            Messages (/messages)
      actions.ts          createMessage server action (public)
  admin/
    page.tsx              login form or settings form
    actions.ts            login, logout, updateSettings
```
A route group `(public)` shares header and footer across both public pages without affecting URLs, and keeps the admin page free of public chrome. Both public pages and the group layout export `dynamic = "force-dynamic"`. `generateMetadata` uses `page_title` (Messages: "Messages · <title>").

### 5. Auth: hardcoded password + HMAC-signed cookie, checked in pages and actions
- `lib/auth.ts`: `ADMIN_PASSWORD = "123456"` constant (as requested). On success, set cookie `admin_session` = `<issuedAt>.<HMAC-SHA256(issuedAt, SESSION_SECRET)>`, with `httpOnly`, `sameSite=lax`, `secure` in production, `path=/`, and a 7-day max-age. `isAdmin()` verifies the signature with `crypto.timingSafeEqual` and checks the age. `SESSION_SECRET` comes from env, with a dev fallback constant and a console warning.
- `/admin/page.tsx` calls `isAdmin()` to decide between `<LoginForm>` and `<SettingsForm>`. Admin Server Actions that write call `isAdmin()` first.
- `createMessage` is deliberately **not** gated (spec: public posting).
*Alternative*: Next.js middleware. It runs on the edge runtime by default and is not sufficient alone since Server Actions must re-check anyway.

### 6. Sticky-note board UI
- `components/messages/MessageBoard.tsx` (client) receives the server-loaded messages and renders `<StickyNote>` items. On successful post it prepends the returned message to local state for instant display, and the action also calls `revalidatePath("/messages")` so a reload or another visitor sees it.
- Note tint: hash of `id` → index into the white-family note palette (decision 14), stable per message. Notes have a 1px hairline/gold-tinted edge, the layered soft shadow, and a faint top "tape" highlight in translucent white. A small rotation (−1.5°…1.5°) is also derived from the hash. Rotation is disabled under `prefers-reduced-motion`, and hover/focus straightens the note and deepens its shadow slightly.
- Grid: CSS grid `grid-template-columns: 1fr` by default, `repeat(2, 1fr)` at `min-width: 640px`, `repeat(3, 1fr)` at `1024px`, `repeat(4, 1fr)` at `1280px`. Notes show name (bold), division (small caps), markdown content, and an optional `<img loading="lazy">` with `max-width: 100%`.
- CTA: on mobile, a fixed floating button at bottom-right (≥ 56px, respects `env(safe-area-inset-bottom)`). From 640px up, an inline button beside the page heading. The empty state repeats the CTA.

### 7. Pop-up form via native `<dialog>`
`components/messages/PostMessageDialog.tsx` uses `<dialog>` with `showModal()`. This gives a free focus trap, Escape to close, `role="dialog"` semantics, and a top-layer backdrop. A backdrop click is detected by comparing the click target to the dialog, and focus is restored to the CTA on `close`. The form uses `useActionState(createMessage)`. The action returns `{ status: "success", message } | { status: "error", fieldErrors, formError, values }` so inputs persist on error. The `::backdrop` is translucent white (`rgb(255 255 255 / 0.7)`) with `backdrop-filter: blur(6px)`, giving a frosted look rather than a dark overlay. Styling: on mobile, a full-viewport sheet (`width: 100%; height: 100dvh` or a bottom sheet with `max-height: 100dvh` and an internally scrolling body, so the soft keyboard doesn't hide the submit button). From 640px up, a centered card of ~32rem max width. The honeypot is an off-screen `website` input with `tabIndex={-1}` and `autoComplete="off"`. The server returns a fake success and skips the write when it is filled.
*Alternative*: a custom portal modal with a focus-trap library. More code and another dependency, for no gain over `<dialog>`, which modern browsers support.

### 8. Mobile-first styling approach
A single `app/globals.css` plus CSS Modules per component, with no Tailwind. Base styles target small screens, and `min-width` media queries (640 / 1024 / 1280) layer on enhancements. Design tokens (colors, spacing, radii, shadows, note palette; values in decision 14) are CSS custom properties on `:root`. Text uses a fluid `clamp()` type scale. Layout uses a `max-width: 72rem` centered container with 16px side padding. Header: title + logo on the left and nav links on the right. On narrow screens the two nav links stay inline (only two items, so no hamburger is needed) and the title truncates with an ellipsis. Home: hero image full-bleed on mobile (`aspect-ratio`, `object-fit: cover`). From 1024px up, a two-column layout with the hero image beside the title and introduction. Tap targets are ≥ 44px.

### 9. Freshness
`updateSettings` calls `revalidatePath("/", "layout")` so both public pages pick up the new title, footer, and hero. `createMessage` calls `revalidatePath("/messages")`. Pages are force-dynamic, so revalidation is belt-and-braces.

### 10. Markdown
`components/Markdown.tsx` wraps `react-markdown` + `remark-gfm`. Raw HTML is not rendered by default, so no sanitizer is needed. Links render with `rel="noopener noreferrer nofollow"` since message content is user-generated.

### 11. Seeding scripts as plain ESM `.mjs`
`scripts/create-table.mjs`, `scripts/seed.mjs`, `scripts/seed-data.mjs`, and a shared `scripts/lib/client.mjs` (dotenv loading `.env.local` then `.env`, config validation, client construction). Run with bare `node` and exposed as `npm run db:create` / `db:seed` / `db:setup`.
- create-table: `DescribeTable` → on `ResourceNotFoundException`, `CreateTable`, then `waitUntilTableExists`.
- seed: about 6 sample messages with **fixed UUIDs** and staggered `created_at`, overwritten on re-run (no duplicates). Settings (including a placeholder `hero_image_url`) are written with `attribute_not_exists(pk)` unless `--force`.

### 12. Local development
`docker-compose.yml` runs `amazon/dynamodb-local` on port 8000. `.env.example` documents all variables. The empty `.env` is filled with local defaults, and `.gitignore` covers `.env*` except `.env.example`.

### 13. Tests
Vitest for pure logic: `validateMessage` (required fields, lengths, URL protocols including `javascript:`), `validateSettings`, session token sign/verify, the note color hash (stable and in range), and seed data shape. `aws-sdk-client-mock` covers `getSettings` fallback, `saveSettings`, `listMessages` ordering, and `createMessage` (server-generated id, key format, ignores client id). UI and responsive behavior are verified manually in browser devtools at 320 / 375 / 768 / 1280px.

### 14. "White angel" visual theme
- **Palette tokens**: `--bg` `#FFFFFF`, `--surface` pearl `#FAF8F5`, `--surface-2` ivory `#F6F1EA`, `--ink` `#2B2B2E` (body text), `--ink-muted` `#6B6A70` (secondary text, ≥4.5:1 on white), `--hairline` `#ECE7E0`, `--gold` `#B8975A` (decorative: rules, borders, icons, large display text only), `--gold-strong` `#8C6D35` (gold text, links, focus rings, and the CTA fill with white text; ≥4.5:1 on white).
- **Note palette** (all near-white, distinguishable by faint tint): pearl `#FBFAF7`, ivory `#FBF6EC`, blush-white `#FCF4F3`, mist-white `#F3F6FA`, champagne-white `#F8F1E4`, each with ink text.
- **Typography**: Cormorant Garamond (500/600) for the site title and headings, Jost (300/400/500) for body and UI, loaded via `next/font/google` (self-hosted at build, `display: swap`, no layout shift). Body is 1rem/1.7 at weight 400 (300 only for large text, for legibility), and headings get generous letter-spacing on small caps labels.
- **Surfaces & depth**: soft layered shadows (e.g. `0 1px 2px rgb(43 43 46 / .04), 0 8px 24px rgb(43 43 46 / .06)`), 12–16px radii, hairline dividers. No heavy borders or dark fills.
- **Angelic touches**: a faint radial "halo" (white → pearl) behind the Home hero and title; thin gold rule ornaments under section headings; the hero image gets soft rounded corners and a gentle shadow. All decoration lives in CSS, with no extra images.
- **Buttons**: the primary CTA is `--gold-strong` fill with white text, pill-shaped. Secondary buttons are white with a gold hairline border. Focus rings are a 2px `--gold-strong` outline with offset.
- **Light-only**: `<meta name="color-scheme" content="light">` and `:root { color-scheme: light; }` so dark-mode devices keep the white theme and native controls stay light. There are no `prefers-color-scheme: dark` overrides.
- **Motion**: 200–300ms opacity/transform transitions only, wrapped in `@media (prefers-reduced-motion: no-preference)`.
- **Admin page**: reuses the same tokens and fonts for consistency, without decorative extras. The admin page is not bound by the public theme requirements.
*Alternative*: Tailwind with a custom theme. Rejected to keep the hand-written CSS-variables approach from decision 8. Pure `#000` text was also rejected: it is too harsh for the soft, elegant feel.

## Risks / Trade-offs

- [White-on-white looks washed out or notes blend into the page] → Hairline edges plus layered shadows, faint note tints, a WCAG contrast check of every token pair, and a check on a real phone in bright light.
- [Champagne gold fails contrast as text] → Decorative `--gold` is never used for small text; text, links, and the CTA use `--gold-strong`.

- [Hardcoded password in source] → Documented as scaffold-only in README. The value lives in one constant, so it is easy to move to env later.
- [Anonymous, unmoderated posting invites spam/abuse] → Honeypot, server-side validation, and length limits. Rate limiting, CAPTCHA, and moderation are follow-ups and noted in the README.
- [User-supplied image URLs (hotlinking, tracking pixels, broken links)] → Only http(s) URLs are accepted. Images are rendered `loading="lazy"` with `referrerPolicy="no-referrer"`, and an `onError` handler hides broken images.
- [Scan for messages degrades with large tables] → Acceptable at scaffold scale. Migrating later means adding a GSI on a `type` attribute or moving to `pk`/`sk`.
- [Dev fallback `SESSION_SECRET`] → Log a warning when it is used. `.env.example` includes a placeholder to replace.
- [`<dialog>` quirks on older mobile browsers] → Target evergreen browsers. Test on iOS Safari and Android Chrome via devtools emulation, plus a real device if available.
- [Next.js / React version churn] → Pin exact versions in `package.json` at implementation time.

## Migration Plan

Not applicable (new project). Rollback means deleting the generated files; the DynamoDB table can be deleted independently.
