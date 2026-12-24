
Messages
key: message:uuid
value: {
    id: uuid,
    name: string,
    division: string,
    content: string, // markdown large text
    media_url?: string, // http(s) link, or /media/uploads/messages/<uuid>.<ext> for an image uploaded to S3
    created_at: string, // ISO time
    updated_at?: string, // ISO time, set when an admin edits the message
}
// Older items may still carry status / published_at from the removed review flow; they are ignored.

Admin 
key: admin:settings
value: {
    page_title: string,
    logo_url: string,       // link, /public path, or /media/uploads/site/<uuid>.<ext> (S3 upload)
    hero_image_url: string, // same as logo_url
    introduction: string, // markdown large text
    footer_text: string,
    ui_texts?: map<string, string>, // overrides of on-page UI texts (labels, buttons, notices…);
                                    // only keys that differ from the built-in defaults in lib/ui-texts.ts are stored
}

RateLimit (upload rate-limit counters; deleted automatically by DynamoDB TTL)
key: ratelimit:<rule>:<client hash>:<window>
value: {
    hits: number,
    expires_at: number, // unix seconds; the table's TTL attribute
}
