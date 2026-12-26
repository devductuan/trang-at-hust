# Proposal

## Why

The site has one message board, so notes written to Trang's children, memories of Trang, and photos of Trang are all mixed together. The site should become "Nhớ về Trang", a parent site with a separate place for each, where an admin can correct where a message belongs, add new sections, and reword anything visitors see.

## What Changes

- The homepage (`/`) becomes **Nhớ về Trang**: the existing cover image, its introduction, and a board of `memories` messages that visitors can post to.
- The current public board becomes **Gửi Thiên Anh, Tú Anh** at `/children`, showing `children` messages. **BREAKING**: the `/messages` page is removed with no redirect, so old links to it show the 404 page.
- A new **Ảnh của Trang** page at `/photographs` shows photos as a gallery. Visitors can post photos there directly.
- Categories become stored records. The three above are built in. An admin can create more, choosing a sticky-note board or a photo gallery. Each new category gets its own page and nav link. Admins can rename any category, and delete one they created while it is empty.
- The navigation bar links to every category page except the homepage, which the site title links to.
- Every message belongs to one category. Existing messages count as `children`. Admins move a message by choosing a category from a dropdown.
- A message can hold up to 5 images instead of one, each with an optional caption and an "also show in Ảnh của Trang" flag (`is_separated`). Visitors can select several photos at once. A flagged image appears both on its message and in the gallery. Existing single images keep working.
- Admins can edit every fixed text on the public pages. Each category page has its own wording.
- The visitor upload limit rises from 10 to 30 images per 10 minutes and from 50 to 150 per day, per IP address.
- Default site title, UI texts, sample data, and documentation are updated to match.

## Capabilities

### New Capabilities
- `category-management`: The categories messages belong to: the built-in ones, and creating, renaming, rewording, and deleting them in the admin area.
- `photo-gallery`: Gallery pages: which images appear, how they are displayed, and posting photos directly.
- `message-management`: What an admin can do with stored messages: list, edit, delete, and move between categories. Edit and delete already exist in the app but have no spec yet.

### Modified Capabilities
- `message-board`: Boards show one category each; messages carry a category and several captioned images; validation covers both; the upload limit is specified.
- `public-site`: The homepage includes the memories board; category pages and navigation come from the stored categories; `/messages` is removed.
- `site-settings`: Every fixed public text is editable.
- `data-seeding`: Sample messages cover all three built-in categories.

The four modified capabilities are defined in the completed but unarchived change `scaffold-nextjs-dynamodb-app`. That change must be archived before this one so the modified requirements have a base to apply to.

## Impact

- **Data**: new `category:<id>` items in the existing table. `message:<uuid>` items gain `category` and `images`; `media_url` is still read but no longer written. No table change and no bulk migration.
- **Code**: public routes, the post and view dialogs, sticky notes, image upload, site header, admin message list, a new admin categories page, message model, validation, UI texts, rate limits, and seed data.
- **Dependencies**: none added.
- **Live content**: a title already customised in the admin is not changed by a deploy, so an admin must set the site title to "Nhớ về Trang". Customised texts of the current board must be re-entered on the new categories page.
- **Out of scope**: moderation before publishing, drag-and-drop upload, reordering images or categories, changing a category's style or address after creation, editing the admin area's own labels, and pagination.
