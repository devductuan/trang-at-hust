# Spec Delta

## MODIFIED Requirements

### Requirement: Seed script
The project SHALL provide a script runnable with Node that writes one `admin:settings` item and a set of sample `message:<uuid>` items matching the documented data structure. The samples SHALL include every built-in category and at least one image flagged for the gallery.

#### Scenario: Seeding an empty table
- **WHEN** the seed script runs against an existing empty table
- **THEN** the table contains an `admin:settings` item (with `page_title`, `logo_url`, `hero_image_url`, and `footer_text`) and at least three message items, each message having `id`, `name`, `division`, `content`, `category`, and a creation timestamp

#### Scenario: Every page has sample content
- **WHEN** the seed script has run against an empty table
- **THEN** the homepage board, `/children`, and `/photographs` each show at least one sample item

#### Scenario: Seeded message keys
- **WHEN** the seed script writes a message
- **THEN** the item key is `message:<id>` where `<id>` is a UUID equal to the item's `id` attribute
