
Messages
key: message:uuid
value: {
    id: uuid,
    category: string, // id of a category; missing (older items) or no longer existing = "children"
    name: string,
    division: string,
    content: string, // markdown large text
    images: [ // 0 to 5; at least 1 in a gallery category
        {
            url: string, // http(s) link, or /media/uploads/messages/<uuid>.<ext> for an image uploaded to S3
            caption?: string,
            is_separated: boolean, // also show in the photographs gallery
        }
    ],
    created_at: string, // ISO time
    updated_at?: string, // ISO time, set when an admin edits or moves the message
}
// Older items have a single `media_url?: string` instead of `images`. It is read as one image and
// replaced by `images` when an admin edits the message.
// Older items may still carry status / published_at from the removed review flow; they are ignored.

Categories
key: category:<id>
value: {
    id: string, // page address (/<id>), derived from the first name; never changes
    name: string, // shown in the navigation bar and the admin dropdowns
    kind: "board" | "gallery", // never changes
    introduction?: string, // markdown at the top of the page; "" hides it; missing = default in lib/categories.ts
    image_url?: string, // picture beside the introduction, same forms as logo_url; blank = the site's hero_image_url
    texts?: map<string, string>, // customised page wording only; defaults in lib/category-texts.ts
    created_at: string, // ISO time
    updated_at?: string, // ISO time
}
// memories (homepage), children and photographs are built in: they exist in lib/categories.ts and
// only get an item once an admin changes their name, introduction or wording. They can't be deleted.

Admin 
key: admin:settings
value: {
    page_title: string,
    logo_url: string,       // link, /public path, or /media/uploads/site/<uuid>.<ext> (S3 upload)
    hero_image_url: string, // same as logo_url
    footer_text: string,
    ui_texts?: map<string, string>, // overrides of on-page UI texts (labels, buttons, notices…);
                                    // only keys that differ from the built-in defaults in lib/ui-texts.ts are stored
}

// Older records may still carry an `introduction`. The children page shows it until an admin saves
// that category, which then has its own.

RateLimit (upload rate-limit counters; deleted automatically by DynamoDB TTL)
key: ratelimit:<rule>:<client hash>:<window>
value: {
    hits: number,
    expires_at: number, // unix seconds; the table's TTL attribute
}
