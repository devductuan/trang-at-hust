# Sitemap and ERD

The site as planned in this change, not as it runs today. See [design.md](./design.md) for the reasoning.

## Sitemap

```mermaid
flowchart TD
    home["<b>Nhớ về Trang</b> (homepage)<br/>/<br/>cover image, introduction, memories board"]
    children["<b>Gửi Thiên Anh, Tú Anh</b><br/>/children<br/>introduction, children board"]
    photos["<b>Ảnh của Trang</b><br/>/photographs<br/>photo gallery"]

    home -->|nav bar| children
    custom["<b>Categories the admin creates</b><br/>/&lt;category id&gt;<br/>introduction, board or photo gallery"]

    home -->|nav bar| photos
    home -->|nav bar| custom

    subgraph adminArea["Admin area (password)"]
        admin["/admin"]
        settings["<b>Cài đặt trang</b><br/>/admin/settings<br/>title, images, page texts"]
        review["<b>Quản lý lời nhắn</b><br/>/admin/review<br/>edit, delete, move category"]
        admin -.->|redirects| settings
        categories["<b>Danh mục</b><br/>/admin/categories<br/>create, rename, introduction, wording, delete"]
        settings <-->|admin nav| review
        review <-->|admin nav| categories
    end
```

- The nav bar is on every public page. The site title links back to the homepage.
- Visitors can post from every public page. A post takes the category of its page.
- No public page links to the admin area.

### Where content appears

```mermaid
flowchart LR
    memories["Message<br/>category: memories"] --> home["/"]
    kids["Message<br/>category: children"] --> children["/children"]
    photo["Message<br/>category: photographs"] -->|all its images| gallery["/photographs"]
    memories -.->|images with is_separated = true| gallery
    kids -.->|images with is_separated = true| gallery
    other["Message<br/>category: created by admin"] --> page["/&lt;category id&gt;"]
    other -.->|images with is_separated = true| gallery
```

An image with `is_separated = true` shows in both places: on its message and in the gallery.

## ERD

```mermaid
erDiagram
    CATEGORY ||--o{ MESSAGE : "has"
    MESSAGE ||--o{ IMAGE : "contains 0 to 5"

    CATEGORY {
        string partition_key PK "pk = category:id"
        string id "page address, never changes"
        string name "shown in nav bar and dropdowns"
        string kind "board or gallery"
        string introduction "markdown, blank hides it"
        string image_url "beside the introduction, blank uses the cover image"
        map texts "customised page wording only"
        string created_at "ISO time"
        string updated_at "optional"
    }

    MESSAGE {
        string partition_key PK "pk = message:uuid"
        string id "UUID"
        string category FK "CATEGORY id"
        string name
        string division
        string content "markdown, max 5000 characters"
        list images "embedded IMAGE entries"
        string created_at "ISO time"
        string updated_at "optional, set by admin changes"
        string media_url "legacy single image, read only"
    }

    IMAGE {
        string url "http(s) link or uploaded file path"
        string caption "optional, max 200 characters"
        boolean is_separated "also show in the gallery"
    }

    SETTINGS {
        string partition_key PK "pk = admin:settings"
        string page_title
        string logo_url
        string hero_image_url
        string footer_text
        map ui_texts "customised page texts only"
        string updated_at "ISO time"
    }

    RATE_LIMIT {
        string partition_key PK "pk = ratelimit:rule:client:window"
        number hits
        number expires_at "TTL, unix seconds"
    }
```

- `partition_key` is the attribute stored as `pk`; Mermaid does not allow that name in a diagram.
- `CATEGORY`, `MESSAGE`, `SETTINGS` and `RATE_LIMIT` are item types in **one DynamoDB table**, told apart by the prefix of `pk`.
- `IMAGE` is not a separate item. Images are stored as a list inside their message.
- `SETTINGS` is a single record. It and `RATE_LIMIT` have no relationship to the other types.
- `memories`, `children` and `photographs` are built in. They work even before a `CATEGORY` record is stored, and cannot be deleted.
- A message in a gallery category must have at least one image.
- Uploaded files are in S3, and `url` holds the path to them.
