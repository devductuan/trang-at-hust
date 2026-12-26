# Tasks

Before writing code, read the relevant guides in `node_modules/next/dist/docs/` (see AGENTS.md). Verify each task with `npm test` and `npm run lint` in addition to what it states. Groups 1 to 5 replace `media_url` and the single board step by step, so type errors in files owned by a later group are expected until group 6 is done.

## 1. Data model and validation

- [x] 1.1 Add `lib/categories.ts` (types, built-ins, `resolveCategory`, `slugify`, reserved ids) and `lib/category-texts.ts` (keys, defaults per kind, overrides). Verify with tests for Vietnamese names including `đ`, an empty slug, reserved and taken ids, stored overrides of built-ins, and unknown categories
- [x] 1.2 In `lib/validation.ts`, add the image type, limits, category name validation, and a kind-aware `validateMessage` with per-row error keys; add the matching error texts to `lib/ui-texts.ts`. Verify with tests for a bad URL, long caption, 6 images, a gallery message without images, and valid upload paths
- [x] 1.3 Add `parseImages(formData)` in `lib/message-form.ts`. Verify with tests for ordering, gaps left by removed rows, blank rows, and an unticked checkbox
- [x] 1.4 In `lib/models/messages.ts`, normalise old items in `toMessage`, and write `category` and `images` in `createMessage`. Verify with tests for a missing category, legacy `media_url`, and a `photographs` create storing `is_separated: true`
- [x] 1.5 Change `updateMessage` to set `images`, remove `media_url`, and refuse to leave a gallery message without images; add `moveMessage` as in design decision 11. Verify with tests for success, message gone, and no images
- [x] 1.6 Add `lib/models/categories.ts` with create, rename, save texts, and delete. Verify with tests for a suffix on conflict, upserting a built-in, refusing to delete a built-in or non-empty category, and a category that no longer exists
- [x] 1.7 Replace `loadMessages` with `loadContent` in `lib/data.ts` as in design decision 3. Verify with tests that one scan returns both types, and that a failure returns the built-in categories with the error flag
- [x] 1.8 Add `galleryItems` in `lib/gallery.ts`. Verify with tests for flagged images on boards, unflagged images in `photographs`, a created gallery showing only its own images, and ordering
- [x] 1.9 Update `dynamo-db-structure.md` and the README table layout with categories, `images`, and legacy `media_url`. Verify the documented fields match the types

## 2. Server actions

- [x] 2.1 Move `createMessage` to `app/(public)/actions.ts`, with category and image handling and its tests. Verify tests cover a category that does not exist, the honeypot, preserved values on error, and layout revalidation
- [x] 2.2 Update `editSubmission` and `deleteSubmission` for several images, including cleanup of only the dropped uploads. Verify with tests that kept uploads are not deleted
- [x] 2.3 Add `moveSubmission`. Verify with tests for no session, a category that does not exist, no images, and success
- [x] 2.4 Add `app/admin/categories/actions.ts` for create, rename, save texts, and delete. Verify with tests that each refuses without a session, and that duplicate names are refused regardless of letter case

## 3. Photo upload

- [x] 3.1 Extract the upload code from `ImageField` into `lib/client-upload.ts`. Verify in the browser that logo and cover image uploads still work, including their error messages
- [x] 3.2 Build `components/ImageListField.tsx` as in design decision 9. Verify in the browser: selecting 5 photos at once, selecting 4 when 3 are present, one failed upload then retry, adding a link, removing a middle row, and reset after posting
- [x] 3.3 Raise `UPLOAD_RATE_RULES` to 30 per 10 minutes and 150 per day, and update the README's upload section. Verify the rate-limit and upload route tests pass with the new values

## 4. Forms and message display

- [x] 4.1 Use `ImageListField` in `PostMessageDialog`, with the category and its form title passed in. Verify that a failed submission keeps every image, caption, and tick, moves focus to the first error, and cannot be sent while an upload is running or failed
- [x] 4.2 Update `StickyNote` ("+N" badge) and `MessageViewDialog` (all images with captions, or one chosen image). Verify with messages that have zero, one, and five images, and with a broken image link

## 5. Admin

- [x] 5.1 Use `ImageListField` in the `ReviewList` edit form. Verify that editing a legacy `media_url` message keeps its image and saves a caption and gallery flag
- [x] 5.2 Add the category dropdown with "Chuyển" button and the category filter with counts to `ReviewList`, with results announced to screen readers. Verify that moving a message updates the list and the public pages, and that moving one without images to a gallery shows the error
- [x] 5.3 Build `/admin/categories` and add it to the admin nav, as in design decision 12. Verify creating a board and a gallery, renaming, changing one category's wording, and deleting an empty category, and that delete is unavailable for built-in and non-empty ones
- [x] 5.4 Update the admin section of the README to cover categories, moving, filtering, captions, and the gallery flag. Verify each described control exists

## 6. Public pages

- [x] 6.1 Update `lib/ui-texts.ts` keys and groups and the default `page_title` as in design decision 13. Verify with tests that stored overrides for removed keys are ignored, and that the new texts appear in `/admin/settings`
- [x] 6.2 Replace `MessageBoard` with `CategoryFeed` for a category and heading level, and add the memories board to the homepage below the introduction. Verify that posting stays on the right board and each page has one `h1`
- [x] 6.3 Build `PhotoGallery`, with empty and load-error states. Verify against the `photo-gallery` spec scenarios, including a direct post appearing first
- [x] 6.4 Add `app/(public)/[category]/page.tsx`. Verify `/children`, `/photographs`, a created board, and a created gallery, and that `/memories` and an unknown address return 404
- [x] 6.5 Update `SiteHeader` and `NavLinks` as in design decision 7. Verify with two and with seven links at 320, 640, and 1280px that every link can be reached, the page does not scroll sideways, and the current page is marked
- [x] 6.6 Delete `app/(public)/messages/` and point any remaining `/messages` links to the new paths. Verify `curl -I localhost:3000/messages` returns 404 with no redirect, and that no code links to or revalidates `/messages`
- [x] 6.7 Verify no public text is hardcoded: set every settings and category text to a marker on a local table, then check each page, dialog, error, and the 404 page for leftover originals
- [x] 6.8 Verify that no type errors remain and that `media_url` is referenced only in the read-time fallback, its removal on edit, the move check from design decision 11, tests, and docs
- [x] 6.9 Update the README's page list. Verify the listed routes match `app/`

## 7. Sample data

- [x] 7.1 Update `scripts/seed-data.mjs` with the new title and introduction, a category for every message, and samples with several images, captions, and a flagged image. Verify that the seed tests check all three built-in categories and a flagged image, and that running the seed twice leaves the same message count

## 8. Integration check

- [x] 8.1 Against DynamoDB Local with one old-format message added by hand, check the full flow: post to each built-in page, flag an image, create a category, move a message into it, then edit and delete as admin, confirming the public pages after each step
- [x] 8.2 Check the public pages, the admin pages, and all dialogs using only the keyboard, and the public pages at 320px width
- [x] 8.3 Verify that `npm test`, `npm run lint`, and `npm run build` all pass

## 9. Introductions per page

- [x] 9.1 Store an introduction per category, editable under Danh mục, with the old settings introduction showing on `/children`, and remove it from the settings form. Verify with unit tests
- [x] 9.2 Show title, introduction, and a button that scrolls to the board on every category page. Verify in the browser at phone and desktop widths
- [x] 9.3 Show a picture beside every introduction, uploaded per category under Danh mục, falling back to the cover image. Verify layout, upload, replacement, and fallback in the browser
- [x] 9.4 Remove the introduction, picture, and scroll button from `/photographs` and their fields from its card in Danh mục. Verify in the browser

## Workflow follow-up

- Archive `scaffold-nextjs-dynamodb-app` before archiving this change, so the modified requirements have a base.
- Update the Purpose of the `message-board` main spec afterwards; it still describes a single Messages page.
- After deploying, follow steps 4 and 5 of the migration plan in design.md.
