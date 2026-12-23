# Trang at HUST

A small Next.js (App Router, TypeScript) site backed by a single DynamoDB table.

- **Home** (`/`): site title, hero image, and introduction (markdown).
- **Messages** (`/messages`): a sticky-note board. Anyone can post a note through the "Post a message" pop-up.
- **Admin** (`/admin`): edit the site settings (title, logo, hero image, introduction, footer). Protected by the password `123456`.

The data model lives in [`dynamo-db-structure.md`](./dynamo-db-structure.md). All DynamoDB access happens on the server.

## Requirements

- Node.js 20.9+ (developed on Node 26)
- Docker, for DynamoDB Local. Alternatively, use an AWS account with a DynamoDB table.

## Quick start

```bash
npm install
cp .env.example .env        # then edit SESSION_SECRET
docker compose up -d        # DynamoDB Local (:8000) + S3 emulator (:9090)
npm run db:setup            # create table + seed sample data
npm run s3:create           # create the image bucket (with S3_ENDPOINT=http://localhost:9090)
npm run dev                 # http://localhost:3000
```

## Database setup

All scripts read the same variables as the app, from `.env.local` and then `.env`:

| Variable | Purpose |
| --- | --- |
| `DYNAMODB_TABLE` | Table name (required) |
| `AWS_REGION` | Region (any value for DynamoDB Local) |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | Credentials (any non-empty value for DynamoDB Local) |
| `DYNAMODB_ENDPOINT` | Set to `http://localhost:8000` for DynamoDB Local; remove it for AWS |
| `SESSION_SECRET` | Signs the admin session cookie |
| `S3_BUCKET` | Bucket for uploaded images (uploads are disabled if unset; pasting links still works) |
| `S3_ENDPOINT` | Set to `http://localhost:9090` for the local S3 emulator; remove it for AWS |
| `S3_REGION` | Optional, if the bucket's region differs from `AWS_REGION` |
| `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | Optional S3-only credentials (otherwise the AWS ones are used) |
| `S3_PUBLIC_BASE_URL` | Optional public/CDN base URL; images then link there instead of `/media/…` |

### Local (DynamoDB Local in Docker)

```bash
docker compose up -d     # start DynamoDB Local (data persists in a Docker volume)
npm run db:create        # create the table if it doesn't exist (safe to re-run)
npm run db:seed          # write default settings + 7 sample messages, 1 awaiting review (safe to re-run)
npm run db:seed -- --force   # also overwrite settings edited in /admin
```

`npm run db:setup` runs `db:create` and then `db:seed`.

The seed is idempotent. Sample messages have fixed IDs, so re-running overwrites them instead of duplicating them. The settings item is only written if it doesn't exist yet, unless you pass `--force`.

To start over, run `docker compose down -v` (this deletes the volume and all local data).

### AWS

1. Remove `DYNAMODB_ENDPOINT` from `.env`.
2. Provide credentials, either with `AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY` or `AWS_PROFILE`/IAM role. The identity needs `dynamodb:DescribeTable`, `CreateTable`, `DescribeTimeToLive`, `UpdateTimeToLive`, `GetItem`, `PutItem`, `UpdateItem`, `DeleteItem`, `Scan`, and `BatchWriteItem` on the table.
3. Set `AWS_REGION` and `DYNAMODB_TABLE`, then run `npm run db:setup`.

## Image uploads (S3)

Visitors can attach a picture to a message, and the admin can set the logo and hero image, either by **uploading a file** or by **pasting a link**. Both end up in the same field (`media_url`, `logo_url`, `hero_image_url`).

- The browser scales photos down to a maximum of 2048 px and re-encodes them, which also strips EXIF/GPS data. GIFs are uploaded unchanged.
- `POST /api/uploads` accepts at most 4 MB, which keeps it under Vercel's 4.5 MB request limit. It checks the file's real type from its bytes (JPEG, PNG, GIF, WebP or AVIF; SVG is refused) and stores it as `uploads/<messages|site>/<uuid>.<ext>`. Message images can be uploaded by anyone; logo and hero uploads require an admin session.
- The bucket can stay **private**. Images are served by the app at `/media/uploads/…`, and only keys of that exact shape are readable. If you put a CDN in front of the bucket, set `S3_PUBLIC_BASE_URL`.
- **Rate limit:** each visitor (by IP) may upload at most **10 images per 10 minutes** and **50 per day** (`UPLOAD_RATE_RULES` in `lib/upload-rules.ts`). Over the limit, the API answers `429` with `Retry-After`, and the form shows "Bạn đã tải lên quá nhiều ảnh…" (editable in the admin). Admin uploads aren't limited. Counters live in the DynamoDB table as `ratelimit:*` items, so the limit holds across server instances. They store an HMAC of the IP, never the IP itself, and expire through DynamoDB TTL on `expires_at`. `npm run db:create` turns that TTL on, also for an existing table. If DynamoDB can't be reached, uploads are allowed and the error is logged.
- When a message is deleted, or its image or the admin's logo/hero is replaced, the old uploaded file is removed from S3. Pasted external links are never touched.

On AWS, remove `S3_ENDPOINT`, set `S3_BUCKET`, and run `npm run s3:create` once (it does nothing if the bucket already exists). The app's identity needs `s3:PutObject`, `s3:GetObject` and `s3:DeleteObject` on `arn:aws:s3:::<bucket>/uploads/*`. No bucket CORS is needed, because uploads go through the app.

### Table layout

A single table with one string partition key `pk` and on-demand billing:

| `pk` | Attributes |
| --- | --- |
| `admin:settings` | `page_title`, `logo_url`, `hero_image_url`, `introduction`, `footer_text`, `ui_texts` (map of UI-text overrides; only non-default values are stored), `updated_at` |
| `ratelimit:<rule>:<client hash>:<window>` | `hits`, `expires_at` (TTL); upload rate-limit counters |
| `message:<uuid>` | `id`, `name`, `division`, `content`, `media_url?`, `status` (`draft`/`published`), `created_at`, `updated_at?`, `published_at?` |

## Admin

`/admin` asks for the password and then has two sections:

- **Cài đặt trang** (`/admin/settings`): site title, logo, hero image, introduction, footer, and every public UI text.
- **Duyệt lời nhắn** (`/admin/review`): submissions waiting for review (with a count badge in the navigation) and already published messages. Admins can publish, unpublish, edit or delete them.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build / serve |
| `npm test` | Unit tests (Vitest) |
| `npm run lint` | Type-check (`tsc --noEmit`) |
| `npm run db:create` / `db:seed` / `db:setup` | Database scripts (see above) |

## Caveats (scaffold-level)

- The admin password `123456` is hardcoded in `lib/auth.ts`. Move it to an env variable before going anywhere near production.
- Anyone can post on the Messages board without moderation. Spam is deterred only by validation, length limits, and a hidden honeypot field. There is no rate limiting or CAPTCHA.
- **Moderation:** visitor submissions are saved as `draft` and stay hidden until an admin publishes them at `/admin/review` ("Duyệt lời nhắn"). There the admin can also edit, unpublish or delete messages. Visitors can only submit; they can't edit or delete anything.
- Every UI text on the public pages (apart from message content) can be edited in the admin under "Chữ hiển thị trên trang". Defaults live in `lib/ui-texts.ts`.
- Anyone can upload images for messages (rate limited per IP). A picture uploaded in a form that is then abandoned stays in the bucket; consider a periodic cleanup of unreferenced `uploads/messages/*` objects.
- The upload rate limit identifies visitors by the first `X-Forwarded-For` address. That's reliable behind Vercel, a load balancer or a reverse proxy that sets the header. If the Node server is exposed directly, clients can fake the header to get around the limit.
- The local S3 emulator (`adobe/s3mock`) is for development only.
- Messages are listed with a filtered `Scan`, which is fine for hundreds of notes. For large volumes, add a GSI or move to a `pk`/`sk` design.
