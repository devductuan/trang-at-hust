# Spec Delta

## ADDED Requirements

### Requirement: Every public text is editable by the admin
An admin SHALL be able to edit every fixed text on the public pages: navigation, headings, buttons, form labels and hints, notices, errors, and descriptions read by screen readers. A blank value SHALL restore the default. Formatted dates and the admin area's own labels are excluded.

#### Scenario: Change a label
- **WHEN** an admin changes the label of the "add photos" button and saves
- **THEN** the new label appears on every public form on the next request

#### Scenario: Restore a default
- **WHEN** an admin clears a customised text and saves
- **THEN** the default text is shown again

#### Scenario: Nothing is fixed in place
- **WHEN** every editable text is replaced with a marker and each public page, dialog, error, and the 404 page is viewed
- **THEN** no original fixed text remains, apart from formatted dates

## MODIFIED Requirements

### Requirement: Settings are stored as a single record
The system SHALL persist site settings as exactly one item in the project's DynamoDB table under the key `admin:settings`, with the attributes `page_title` (string), `logo_url` (string), `hero_image_url` (string), and `footer_text` (string). Introductions belong to categories.

#### Scenario: Settings item shape
- **WHEN** settings are saved
- **THEN** the table contains one item keyed `admin:settings` holding `page_title`, `logo_url`, `hero_image_url`, and `footer_text`

### Requirement: Settings are updatable by an authenticated admin
The system SHALL allow an authenticated admin to update all settings fields (page title, logo URL, hero image URL, footer text), and SHALL reject updates from unauthenticated requests without changing stored data.

#### Scenario: Authenticated update
- **WHEN** an authenticated admin submits new settings values
- **THEN** the `admin:settings` item holds the submitted values and the admin sees a success confirmation

#### Scenario: Unauthenticated update
- **WHEN** a request without a valid admin session attempts to update settings
- **THEN** the update is rejected and the stored settings remain unchanged
