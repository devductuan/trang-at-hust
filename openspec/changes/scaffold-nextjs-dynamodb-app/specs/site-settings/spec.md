# Spec Delta

## Purpose

Owns the single site-settings record (page title, logo URL, hero image URL, introduction, footer text) that is stored in DynamoDB and drives the public layout and home page.

## ADDED Requirements

### Requirement: Settings are stored as a single record
The system SHALL persist site settings as exactly one item in the project's DynamoDB table under the key `admin:settings`, with the attributes `page_title` (string), `logo_url` (string), `hero_image_url` (string), `introduction` (markdown string), and `footer_text` (string).

#### Scenario: Settings item shape
- **WHEN** settings are saved
- **THEN** the table contains one item keyed `admin:settings` holding `page_title`, `logo_url`, `hero_image_url`, `introduction`, and `footer_text`

### Requirement: Settings are readable server-side
The system SHALL read the settings record on the server when rendering pages, and SHALL fall back to built-in default values when the record does not exist.

#### Scenario: Settings record exists
- **WHEN** a page is rendered and the `admin:settings` item exists
- **THEN** the rendered page uses the stored values

#### Scenario: Settings record missing
- **WHEN** a page is rendered and no `admin:settings` item exists
- **THEN** the page renders using default values (including a non-empty default title) without an error

### Requirement: Settings are updatable by an authenticated admin
The system SHALL allow an authenticated admin to update all settings fields (page title, logo URL, hero image URL, introduction, footer text), and SHALL reject updates from unauthenticated requests without changing stored data.

#### Scenario: Authenticated update
- **WHEN** an authenticated admin submits new settings values
- **THEN** the `admin:settings` item is overwritten with the submitted values and the admin sees a success confirmation

#### Scenario: Unauthenticated update
- **WHEN** a request without a valid admin session attempts to update settings
- **THEN** the update is rejected and the stored settings remain unchanged

### Requirement: Page title is required
The system SHALL reject a settings update whose `page_title` is empty or only whitespace.

#### Scenario: Empty title submitted
- **WHEN** an authenticated admin submits settings with an empty `page_title`
- **THEN** the update is rejected, a validation message is shown, and the stored settings remain unchanged

### Requirement: Updated settings appear on the public site
The system SHALL show updated settings on the public page on the next request after a successful update, without a rebuild or restart.

#### Scenario: Title change propagates
- **WHEN** the admin changes `page_title` to "New Title" and then any public page is loaded
- **THEN** the public header shows "New Title"

#### Scenario: Hero image change propagates
- **WHEN** the admin changes `hero_image_url` and then the Home page is loaded
- **THEN** the Home page shows the new hero image
