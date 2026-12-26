# Design

## Context

See proposal.md for motivation and `specs/` for behaviour. What shapes the approach:

- One DynamoDB table, `pk` only. `listMessages()` scans all `message:` items and sorts in code.
- A message has one optional `media_url`. It is used in the model, validation, post dialog, admin edit form, sticky note, view dialog, and upload cleanup.
- `ImageField` puts its URL in a named text input, uploads one file through `/api/uploads`, and restores its default on `form.reset()`.
- `PostMessageDialog` submits a `FormData` to a server action. `ReviewList` turns its form into a plain object for `editSubmission`.
- Public texts are admin-editable `ui_texts`. Only overrides are stored, and unknown keys are ignored on read.
- The live table already holds messages without `category` or `images`, and has no category items.

## Goals / Non-Goals

**Goals:**
- Old items work without a migration script.
- One board, one gallery, and one form component serve every category, built in or created.

**Non-Goals:**
- Indexes or pagination. A scan is still adequate at this scale.
- A separate record type for images.

## Decisions

### 1. Data shape
```
category:<id>   { id, name, kind: "board" | "gallery", introduction?, image_url?, texts?: map, created_at, updated_at? }
message:<uuid>  { ..., category: <category id>, images: [{ url, caption?, is_separated }] }
```
Categories are a new item type in the existing table, which is this project's equivalent of a separate table. A real second table would add an environment variable, a script, and permissions for a handful of records.

Images are embedded in the message item, since they are always read and written with it. The diagram's `isSeperated`/`isSeparated` becomes `is_separated`, matching `created_at` and `media_url`. At 5 images the item stays far below DynamoDB's 400 KB limit.

Limits (`images: 5`, `caption: 200`, `categoryName: 60`) and shared types live in `lib/validation.ts`, which both client and server can import.

### 2. Built-in categories are code defaults, overlaid by stored items
`lib/categories.ts` defines `memories`, `children`, and `photographs`. Stored `category:` items override their name and texts, and add the created ones. This is how settings defaults already work, so a deploy needs no seeding. Renaming a built-in category upserts its item. `kind` and `id` always come from code for built-ins, and never change for created categories.

*Alternative*: require three seeded rows. The site would break on the live table until someone ran a script.

### 3. One scan loads messages and categories
`loadContent()` replaces `loadMessages()`: one scan for keys beginning with `message:` or `category:`, cached per request and shared by the layout and the page. Loading both together means a failure cannot make a message look as if its category were missing. When it fails, the header shows the built-in categories, built-in pages show the unavailable notice, and any other address that could be a created category shows that notice instead of a 404.

`toMessage` turns a lone `media_url` into a one-entry `images` and a missing category into `children`. `resolveCategory` maps a category that no longer exists to `children`. Creates write `images`; edits set `images` and remove `media_url`.

*Alternative*: a backfill script. It adds a deploy step and a window where code and data disagree.

### 4. The gallery rule is one pure function
`galleryItems(messages, categoryId)` in `lib/gallery.ts` returns `{ message, image, index }[]`:
- `photographs`: images where `is_separated` is true, or whose message is in `photographs`.
- any other gallery: all images of its own messages.

The second half of the `photographs` rule matters for moves: a message moved there with no flagged images would otherwise be visible nowhere. It also lets a move change only `category`, so moving back restores the earlier state. Direct posts to `photographs` store `is_separated: true`, so they stay in that gallery if later moved.

### 5. Routes
```
app/(public)/page.tsx              /            hero + intro + memories board
app/(public)/[category]/page.tsx   /<id>        board or gallery, by kind
app/(public)/actions.ts            createMessage (from messages/actions.ts)
app/admin/categories/page.tsx      /admin/categories
```
The dynamic page calls `notFound()` for an unknown id and for `memories`. Fixed routes such as `/admin` take priority over it. The `app/(public)/messages/` folder is deleted and no redirect is added, so `/messages` is a 404.

Every write calls `revalidatePath("/", "layout")`, as `updateSettings` already does, because a category or message change can affect the header and several pages.

### 6. Category ids
`slugify` lowercases the name, maps `đ` to `d`, strips accents, and joins words with hyphens. An empty result becomes `danh-muc`. A slug that is taken or reserved gets `-2`, `-3`, and so on. Reserved: `admin`, `api`, `media`, `messages`, and the built-in ids. The write is conditional on the key not existing, and retries with the next suffix.

The id is both the address and the reference stored in messages, so it never changes. This keeps links stable and makes a rename a single write.

### 7. Header
The title is the homepage link, and the nav lists the other categories: `children`, `photographs`, then created ones by `created_at`. Below 640px the nav is a full-width row under the title that scrolls sideways inside itself when links overflow, with the current link scrolled into view. From 640px it sits beside the title and wraps when needed.

### 8. Board and gallery components
- `CategoryFeed` replaces `MessageBoard`: heading, call-to-action, toast, dialogs, and either notes or `PhotoGallery`. It takes a category and its resolved texts. `CategorySection` loads its data on the server.
- `CategoryView` is the whole page for every category except `photographs`, which opens straight on its photos with its name as the `h1`: `h1` title (the site title on the homepage, else the category name), introduction, a button linking to `#board`, then `CategorySection` with an `h2`. Scrolling is a plain anchor with CSS smooth scrolling, turned off for reduced motion.
- `StickyNote` shows the first image and a "+N" badge. `MessageViewDialog` shows all images with captions, and accepts an optional single image for gallery use.
- `PhotoGallery` is a new client component: a CSS grid (2 columns on phones, 3 from 640px, 4 from 1024px) of buttons that open `MessageViewDialog` with the chosen image.

### 9. Several photos in forms
A new `ImageListField` is used by the post dialog and the admin edit form. It has one "add photos" button backed by `<input type="file" multiple>`, and an "add a link" button. Each image is a row with a preview, a link input (hidden for uploaded files), caption, `is_separated` checkbox, and remove button. The upload code in `ImageField` moves to `lib/client-upload.ts` so both components share it; `ImageField` keeps serving the logo and cover image.

Selected files each get a row at once, up to 5 in total, and upload **one after another** in the order selected. Resizing five phone photos in parallel can exhaust memory on older phones. A failed row keeps its file, so retry works without choosing it again. Submitting is blocked while a row is uploading or failed, so a photo is never dropped silently.

Inputs are named `images.<n>.url`, `images.<n>.caption`, and `images.<n>.is_separated`. `parseImages(formData)` in `lib/message-form.ts` collects the indexes in order and drops rows without a URL. Rows have stable keys, and a form reset returns to the initial rows. Field errors use `images` for the list and `images.<n>.url` / `images.<n>.caption` for a row.

For `photographs`, the checkbox is replaced by a hidden input that preserves the stored value on admin edits. On create, the server forces `true`.

*Alternative*: one request carrying all files. Five photos could exceed Vercel's 4.5 MB request limit, and one failure would lose them all.

### 10. Upload limit
`UPLOAD_RATE_RULES` changes from 10 to 30 per 10 minutes and from 50 to 150 per day. The old limit allowed only two full posts, and people on one shared network count as one visitor.

### 11. Server rules
- `createMessage` checks that the submitted category exists and passes its kind to `validateMessage`, which requires an image for galleries.
- `moveSubmission(id, category)` checks `isAdmin()` and that the category exists, then calls `moveMessage`, a conditional update on `category` and `updated_at`. For a gallery the condition also requires a non-empty `images` or a `media_url`. `ReturnValuesOnConditionCheckFailure: "ALL_OLD"` distinguishes "no images" from "message is gone".
- `updateMessage` with no images adds the condition that the stored category is not one of the gallery ids.
- `deleteCategory` refuses built-ins, and refuses when a consistent scan finds a message using the category.
- After an edit, uploads in the previous `images` that are absent from the new list are deleted. A delete removes them all.

### 12. Admin UI
- `/admin/review`: each message has a category dropdown with a "Chuyển" button, so arrowing through options by keyboard does not move anything. The filter is also a dropdown, with counts. A link leads to the categories page.
- `/admin/categories` ("Danh mục"), added to the admin nav: a create form (name, style), and one card per category with its name, address, style, message count, wording, and delete. Delete is disabled with an explanation for built-in and non-empty categories.

### 13. Texts
Every fixed public text is in one of two places:
- **Category `introduction`**: markdown, up to 5000 characters, edited under Danh mục. Blank hides it. The introduction previously saved in the settings shows on `/children` until that category is saved, so no migration is needed; saving settings leaves the old value in place.
- **Category `image_url`**: picture beside the introduction, uploaded or linked under Danh mục. Blank falls back to the site's `hero_image_url`, then `/hero.svg`. The homepage keeps using `hero_image_url`. Replaced uploads are deleted.
- **Category `texts`**: scroll button, board heading, small heading line, call-to-action and its short phone version, empty notice and its button, success message, and form title. Defaults depend on the kind. The page title is the category name, so the board heading defaults to "Lời nhắn", "Những tấm ảnh", or "Kỷ niệm về Trang" for `memories`. Keys and defaults live in `lib/category-texts.ts` and reuse the existing override helpers.
- **`ui_texts`** in settings: everything shared, such as form fields, image rows, errors, note and photo descriptions, and the 404 page.

`nav_home`, `nav_messages`, `home_cta`, and the `messages_*` keys that move to categories are removed from `ui_texts`. The default `page_title` becomes "Nhớ về Trang". Navigation and admin dropdowns both use the category name, so they always agree.

### 14. Assumption
`content` stays required for photo posts, as on the boards.

## Risks / Trade-offs

- [A visitor posts to a category in the moment between the emptiness check and its deletion] → The message is not lost: it shows under `children`, where an admin can move it.
- [Many categories crowd the header] → The nav scrolls on phones and wraps on wide screens. There is no cap.
- [Each public page scans the whole table] → The same as today; categories add a handful of items.
- [The higher upload limit gives an abuser three times the storage] → It is still capped per IP and per file, and sits in one constant.
- [Anything a visitor flags or posts reaches a gallery without review] → This matches how messages already work. Admins can clear the flag, move, or delete.
- [Custom wording of the current board disappears from settings] → Note it before deploying and re-enter it under Danh mục.
- [Previously shared or bookmarked `/messages` links stop working] → Accepted: the old page should not exist. The 404 page links to the homepage.

## Migration Plan

1. Archive `scaffold-nextjs-dynamodb-app` before archiving this change.
2. Note any customised board texts in `/admin/settings`.
3. Deploy. No table or bucket changes are needed.
4. In `/admin/settings`, set the title to "Nhớ về Trang". The old introduction now shows on `/children`; review it and write the other pages' introductions in `/admin/categories`. Re-enter custom board wording in `/admin/categories`.
5. In `/admin/review`, move existing messages that are memories out of `children`.

**Rollback**: redeploy the previous version. It ignores categories and `images`, so all messages return to one board, and images on messages created or edited since the deploy are hidden, not lost. They return when this version is redeployed.
