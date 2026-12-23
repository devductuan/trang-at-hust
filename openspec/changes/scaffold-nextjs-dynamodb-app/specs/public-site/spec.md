# Spec Delta

## Purpose

Defines the publicly accessible pages' shared layout (header with navigation, footer), the Home page, and the mobile-first responsive behavior all public pages must follow.

## ADDED Requirements

### Requirement: Public pages are accessible without authentication
The system SHALL serve the public pages `/` (Home) and `/messages` (Messages) to any visitor without requiring a password.

#### Scenario: Anonymous visit to Home
- **WHEN** a visitor with no session requests `/`
- **THEN** the Home page is returned with HTTP 200

#### Scenario: Anonymous visit to Messages
- **WHEN** a visitor with no session requests `/messages`
- **THEN** the Messages page is returned with HTTP 200

### Requirement: Header shows the site title
Every public page SHALL display a header containing the current `page_title` from site settings, and SHALL display the logo from `logo_url` when it is non-empty.

#### Scenario: Title in header
- **WHEN** site settings have `page_title` "Trang at HUST" and a visitor opens any public page
- **THEN** the header displays "Trang at HUST"

#### Scenario: No logo configured
- **WHEN** `logo_url` is empty
- **THEN** the header renders the title without a broken image

### Requirement: Header provides navigation between public pages
The header SHALL contain navigation links to Home (`/`) and Messages (`/messages`), and SHALL visually indicate the link for the current page.

#### Scenario: Navigate to Messages
- **WHEN** a visitor on Home activates the "Messages" link in the header
- **THEN** the Messages page is shown and its header link is marked as current

#### Scenario: Navigate back to Home
- **WHEN** a visitor on Messages activates the "Home" link or the site title
- **THEN** the Home page is shown

### Requirement: Footer shows footer text
Every public page SHALL display a footer containing the current `footer_text` from site settings.

#### Scenario: Footer text rendered
- **WHEN** site settings have `footer_text` "© 2026 Example"
- **THEN** each public page footer displays "© 2026 Example"

### Requirement: Home shows title, hero image, and introduction
The Home page SHALL display the `page_title` as its main heading, the image from `hero_image_url` with descriptive alt text, and the `introduction` rendered as markdown. When `hero_image_url` is empty, the page SHALL omit the image without a broken image.

#### Scenario: Hero image configured
- **WHEN** `hero_image_url` is set and a visitor opens `/`
- **THEN** the page shows the hero image along with the title and introduction

#### Scenario: Hero image missing
- **WHEN** `hero_image_url` is empty
- **THEN** the page shows the title and introduction and no image element

### Requirement: Markdown is rendered safely
Public pages SHALL render markdown content (introduction and message content) as formatted text, and SHALL NOT execute raw HTML or scripts contained in it.

#### Scenario: Markdown formatting
- **WHEN** `introduction` contains `**hello**`
- **THEN** the page shows "hello" in bold

#### Scenario: Script in markdown
- **WHEN** markdown content contains a `<script>` tag
- **THEN** the script is not executed

### Requirement: Public UI is mobile-first and responsive
Public pages SHALL be designed for small screens first and SHALL adapt to larger screens. They SHALL be usable without horizontal page scrolling from 320px viewport width upward, and interactive targets SHALL be at least 44×44 CSS px.

#### Scenario: Narrow phone
- **WHEN** a public page is viewed at 320px width
- **THEN** all content fits without horizontal scrolling and the header navigation remains reachable

#### Scenario: Desktop
- **WHEN** a public page is viewed at 1280px width
- **THEN** content is constrained to a readable max width and the layout uses the extra space (e.g. hero and introduction side by side, or more note columns)

#### Scenario: Images scale
- **WHEN** a hero or note image is wider than the viewport
- **THEN** it scales down to fit its container while keeping its aspect ratio

### Requirement: Visual theme is white and elegant
Public pages SHALL use a white, "white angel" elegant theme: white or near-white backgrounds (pearl, ivory), soft charcoal text, one muted champagne-gold accent used sparingly, a refined serif for headings, a light sans-serif for body text, generous white space, hairline dividers, and soft diffused shadows instead of heavy borders.

#### Scenario: Page background
- **WHEN** any public page is viewed
- **THEN** the page background is white or near-white and no dark or saturated color fills large areas

#### Scenario: Typography
- **WHEN** any public page is viewed
- **THEN** headings (site title, page headings) use the serif display typeface and body text uses the sans-serif typeface

#### Scenario: Accent usage
- **WHEN** interactive elements (primary call-to-action, active nav link, focus ring) are shown
- **THEN** they use the champagne-gold accent, and the accent is not used as a large background fill

### Requirement: Theme stays light and readable
The theme SHALL remain light when the device prefers a dark color scheme. All text and essential UI SHALL meet WCAG 2.1 AA contrast against its background (4.5:1 for body text, 3:1 for large text and UI boundaries such as focus rings).

#### Scenario: Device in dark mode
- **WHEN** a visitor whose system uses dark mode opens a public page
- **THEN** the page still renders the white theme, including form controls and scrollbars

#### Scenario: Contrast
- **WHEN** text and its background color pairs are measured
- **THEN** each pair meets the WCAG AA ratios above

### Requirement: Motion is gentle and optional
Public pages SHALL use only subtle transitions (fades, soft lifts), and SHALL disable non-essential motion when the visitor prefers reduced motion.

#### Scenario: Reduced motion
- **WHEN** a visitor with `prefers-reduced-motion: reduce` opens a public page or the pop-up
- **THEN** content appears without fade, slide, or rotation animation

### Requirement: Data store failure is handled
Public pages SHALL show a readable error state, not a crash page, when DynamoDB cannot be reached.

#### Scenario: DynamoDB unreachable
- **WHEN** the data store request fails while rendering a public page
- **THEN** the page renders the layout with default settings and a message that content is unavailable
