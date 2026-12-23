# Tasks

## 1. Project scaffold

- [x] 1.1 Create `package.json` (scripts: `dev`, `build`, `start`, `lint`, `test`, `db:create`, `db:seed`, `db:setup`) with pinned `next`, `react`, `react-dom`, `typescript`, `@types/node`, `@types/react`, `@types/react-dom`, `@aws-sdk/client-dynamodb`, `@aws-sdk/lib-dynamodb`, `react-markdown`, `remark-gfm`, `server-only`, `dotenv`, `vitest`, `aws-sdk-client-mock`; verify `npm install` succeeds
- [x] 1.2 Add `tsconfig.json`, `next.config.ts`, `next-env.d.ts`, `.gitignore` (ignoring `node_modules`, `.next`, `.env*` except `.env.example`), and a root `app/layout.tsx` (html shell, viewport meta, `color-scheme: light` meta, Cormorant Garamond + Jost via `next/font/google`) + `app/globals.css` with mobile-first base styles, the "white angel" theme tokens from design decision 14 (palette, note palette, shadows, radii, spacing), fluid type scale, reduced-motion guard, and the `640/1024/1280` breakpoint convention; verify `npx tsc --noEmit` passes and a blank page renders white with serif/sans fonts loaded
- [x] 1.3 Add `.env.example` (`AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `DYNAMODB_TABLE`, `DYNAMODB_ENDPOINT`, `SESSION_SECRET`), fill the empty `.env` with DynamoDB Local defaults, and add `docker-compose.yml` for `amazon/dynamodb-local` on port 8000; verify `docker compose up -d` exposes port 8000

## 2. DynamoDB data layer and validation

- [x] 2.1 Implement `lib/dynamo.ts` (server-only singleton `DynamoDBDocumentClient` from env, honoring `DYNAMODB_ENDPOINT`, exporting the table name) and verify it type-checks and throws a clear error when `DYNAMODB_TABLE` is unset
- [x] 2.2 Implement `lib/validation.ts` with `validateSettings` (trimmed non-empty title; `logo_url`, `hero_image_url`, `introduction`, `footer_text` default to `""`) and `validateMessage` (required name/division/content, limits 80/80/2000, optional `media_url` must be absolute http/https); add Vitest tests including `javascript:` URL rejection and whitespace-only fields; verify `npm test` passes
- [x] 2.3 Implement `lib/models/settings.ts` (`Settings` type incl. `hero_image_url`, `DEFAULT_SETTINGS`, `getSettings` with default fallback, `saveSettings` writing `pk = "admin:settings"`); add `aws-sdk-client-mock` tests for missing-item fallback and save; verify `npm test` passes
- [x] 2.4 Implement `lib/models/messages.ts` (`Message` type, `listMessages` scanning `begins_with(pk, "message:")` sorted newest first, `createMessage` generating UUID + `created_at` with `attribute_not_exists(pk)` and ignoring client ids); add mocked tests for filter, ordering, key format `message:<id>`, and ignored client id; verify `npm test` passes

## 3. Data seeding scripts

- [x] 3.1 Implement `scripts/lib/client.mjs` (load `.env.local` then `.env` with dotenv, validate required vars with readable errors and non-zero exit, build client with optional endpoint) and verify running a script with `DYNAMODB_TABLE` unset prints the missing variable and exits non-zero
- [x] 3.2 Implement `scripts/create-table.mjs` (DescribeTable → CreateTable with `pk` HASH, `PAY_PER_REQUEST` → wait until active; no-op when it exists) and verify against DynamoDB Local that the first run creates the table and the second run reports it exists, both exiting 0
- [x] 3.3 Implement `scripts/seed-data.mjs` (default settings incl. placeholder `hero_image_url`; ~6 messages with fixed UUIDs, staggered `created_at`, some with `media_url`) and `scripts/seed.mjs` (settings with `attribute_not_exists(pk)` unless `--force`); add a Vitest test checking seed data shape (`pk = message:<id>`, valid per `validateMessage`); verify against DynamoDB Local that running seed twice leaves the same message count
- [x] 3.4 Add a README "Database setup" section documenting `docker compose up -d`, `npm run db:create`, `npm run db:seed [-- --force]`, and AWS (non-local) usage; verify the documented commands run as written from a clean table

## 4. Admin authentication

- [x] 4.1 Implement `lib/auth.ts` (`ADMIN_PASSWORD = "123456"`, HMAC-signed `admin_session` cookie with issued-at, `createSession`, `clearSession`, `isAdmin` using `timingSafeEqual` and max-age check, dev-fallback `SESSION_SECRET` warning); add Vitest tests for valid, tampered, and expired tokens; verify `npm test` passes
- [x] 4.2 Implement `app/admin/actions.ts` Server Actions `login` (wrong password → error, no cookie) and `logout`, plus `components/admin/LoginForm.tsx` using `useActionState`; verify manually that `000000` shows "incorrect password" and `123456` sets an HTTP-only cookie (DevTools)
- [x] 4.3 Implement `app/admin/page.tsx` that renders the login form when `isAdmin()` is false and the settings area plus a logout button when true; verify manually that reload keeps the session and logout returns to the password form

## 5. Site settings editing

- [x] 5.1 Add `updateSettings` Server Action (checks `isAdmin()` first, validates, calls `saveSettings`, `revalidatePath("/", "layout")`) and `components/admin/SettingsForm.tsx` with fields for page title, logo URL, hero image URL, introduction (textarea), footer text, and success/error states; verify manually that an empty title shows a validation error and a valid save shows success
- [x] 5.2 Verify the server-side guard: invoke the update action without the session cookie (e.g. after logout, replay the request via DevTools/curl) and confirm DynamoDB `admin:settings` is unchanged

## 6. Public layout and Home

- [x] 6.1 Implement `components/Markdown.tsx` (react-markdown + remark-gfm, no raw HTML, links with `rel="noopener noreferrer nofollow"`) and verify `**hello**` renders bold and a `<script>` tag renders as inert text
- [x] 6.2 Implement `components/SiteHeader.tsx` (title linking to `/`, optional logo only when `logo_url` non-empty, nav links Home/Messages with `aria-current` on the active one, title ellipsis on narrow screens, ≥44px tap targets; serif title, hairline bottom divider, gold active-link indicator) and `components/SiteFooter.tsx` (pearl surface, muted text, thin gold rule); verify at 320px the header fits without horizontal scroll and both links are tappable
- [x] 6.3 Implement `app/(public)/layout.tsx` (force-dynamic, loads settings with DynamoDB error fallback to defaults, renders header/footer around children) and verify both public routes share the header/footer while `/admin` does not
- [x] 6.4 Implement `app/(public)/page.tsx` Home (`generateMetadata` from `page_title`, h1 title, hero `<img>` with alt text omitted when `hero_image_url` empty, markdown introduction; full-bleed hero on mobile, two-column from 1024px; radial white→pearl halo behind the hero/title, gold rule under the heading, softly rounded and shadowed hero; "content unavailable" notice on DynamoDB error); verify at 320/768/1280px with and without a hero image, and with DynamoDB Local stopped
- [x] 6.5 Verify the theme on both public pages: every text/background token pair meets WCAG AA (check with devtools contrast or a contrast checker, documenting the ratios in a comment in `globals.css`); with devtools emulating `prefers-color-scheme: dark` the site stays white including form controls; with `prefers-reduced-motion: reduce` no fades, slides, or rotations occur

## 7. Messages board

- [x] 7.1 Implement `lib/noteStyle.ts` (stable hash of id → palette index and small rotation) with a Vitest test that output is deterministic and in range; verify `npm test` passes
- [x] 7.2 Implement `components/messages/StickyNote.tsx` (white-family tint from 7.1, hairline/gold edge, soft layered shadow, translucent "tape" highlight, serif name; name, division, markdown content, optional lazy `<img>` with `referrerPolicy="no-referrer"` and broken-image hiding; rotation disabled under `prefers-reduced-motion`) and `MessageBoard.tsx` (responsive grid 1/2/3/4 columns at base/640/1024/1280, empty state with CTA); verify column counts at 375/768/1024/1280px and no horizontal scroll at 320px
- [x] 7.3 Implement `app/(public)/messages/page.tsx` (force-dynamic, metadata "Messages · <title>", loads messages newest first, renders board, error notice on DynamoDB failure) and verify seeded messages appear as sticky notes with stable colors across reloads
- [x] 7.4 Implement `app/(public)/messages/actions.ts` `createMessage` Server Action (no auth; honeypot → fake success without write; `validateMessage`; `createMessage` model; `revalidatePath("/messages")`; returns success with the new message, or field errors + submitted values; catches DynamoDB errors as a retryable form error) and verify via a mocked-model Vitest test that the honeypot skips the write and invalid input returns field errors
- [x] 7.5 Implement `components/messages/PostMessageDialog.tsx` (native `<dialog>` + `showModal()`, `useActionState`, fields name/division/content/image URL with `required`/`maxLength`, hidden honeypot, close button + Esc + backdrop click, focus to first field on open and back to CTA on close; full-screen sheet with scrollable body below 640px, centered card above; white card surface over a frosted translucent-white `::backdrop`, serif dialog heading) and the CTA (pill button in `--gold-strong` with white text; floating bottom-right on mobile respecting safe-area inset, inline from 640px); verify manually: open/close via all three methods, an empty content field shows an error and keeps other values, a `javascript:` URL is rejected, and a valid post closes the dialog and prepends the new note without a full reload
- [x] 7.6 Verify mobile usability in devtools emulation (iPhone SE 375×667 and a 320px width): dialog fields and submit button stay reachable with the on-screen keyboard area, the floating CTA does not cover the last note's content, and keyboard-only navigation can open, fill, and submit the form

## 8. Integration check

- [x] 8.1 End-to-end against DynamoDB Local: `docker compose up -d && npm run db:setup && npm run dev`; confirm `/` shows seeded title, hero, introduction, and footer; navigate via the header to `/messages` and see seeded sticky notes; post a note from the pop-up and confirm it appears and persists after reload in a second browser; log in at `/admin` with `123456`, change the title and hero image URL, and confirm both public pages reflect them; confirm `npm run build` and `npm test` succeed
