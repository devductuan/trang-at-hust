# Spec Delta

## Purpose

Provides the public Messages page, which shows all stored messages as sticky notes and lets any visitor post a new note through a pop-up form.

## ADDED Requirements

### Requirement: Messages are shown as sticky notes
The Messages page SHALL display every stored message as a sticky-note card showing the author `name`, `division`, markdown-rendered `content`, and the image from `media_url` when present. Notes SHALL be ordered newest first.

#### Scenario: Messages present
- **WHEN** the table contains message items and a visitor opens `/messages`
- **THEN** each message appears as a sticky note with its name, division, and rendered content, newest first

#### Scenario: Message without media
- **WHEN** a message has no `media_url`
- **THEN** its note is displayed without an image element

#### Scenario: No messages
- **WHEN** the table contains no message items
- **THEN** the page shows an empty-state notice inviting the visitor to post the first message, plus the call-to-action

### Requirement: Sticky notes have a varied, note-like appearance
Each note SHALL use one of several soft white-family tints that fit the white theme (pearl, ivory, blush-white, mist-white, champagne-white). Each note SHALL stand out from the white page through a soft shadow and a hairline or gold edge. The tint SHALL be stable for a given message across page loads.

#### Scenario: Stable color
- **WHEN** the Messages page is loaded twice
- **THEN** each message's note has the same tint both times

#### Scenario: Notes distinguishable on white
- **WHEN** notes are displayed on the white page background
- **THEN** each note's boundary is visible through its shadow and edge, and no note uses a saturated or dark fill

### Requirement: Call-to-action and pop-up follow the theme
The "Post a message" call-to-action SHALL use the champagne-gold accent. The pop-up SHALL appear as a white card over a soft, translucent white backdrop, with serif headings consistent with the rest of the site.

#### Scenario: Pop-up appearance
- **WHEN** the pop-up is open
- **THEN** the page behind is softened by a light translucent backdrop (not a dark overlay) and the form sits on a white surface

### Requirement: Note grid is responsive
The note grid SHALL show one column on narrow phones and SHALL increase the number of columns as the viewport widens (at least two on tablet widths and at least three on desktop widths).

#### Scenario: Phone layout
- **WHEN** `/messages` is viewed at 375px width
- **THEN** notes are stacked in a single column with no horizontal scrolling

#### Scenario: Desktop layout
- **WHEN** `/messages` is viewed at 1280px width
- **THEN** notes are arranged in three or more columns

### Requirement: Call-to-action opens a pop-up form
The Messages page SHALL show a prominent "Post a message" call-to-action that stays easy to reach on mobile. Activating it SHALL open a modal pop-up containing the new-message form.

#### Scenario: Open the form
- **WHEN** a visitor activates "Post a message"
- **THEN** a modal pop-up with the form opens and focus moves to its first field

#### Scenario: Mobile presentation
- **WHEN** the pop-up opens on a viewport narrower than 640px
- **THEN** it fills the screen (or slides up as a full-width sheet) and its fields and buttons remain usable with the on-screen keyboard open

### Requirement: Pop-up is accessible and dismissible
The pop-up SHALL be announced as a dialog, keep keyboard focus inside while open, and close via a visible close/cancel button, the Escape key, or a backdrop tap, returning focus to the call-to-action.

#### Scenario: Escape closes
- **WHEN** the pop-up is open and the visitor presses Escape
- **THEN** the pop-up closes, nothing is posted, and focus returns to "Post a message"

### Requirement: Visitors can post a message without logging in
The form SHALL collect `name`, `division`, `content` (markdown), and an optional image URL (`media_url`). Submitting a valid form SHALL store a new message without requiring an admin session. The message SHALL be visible to all visitors immediately, with no moderation.

#### Scenario: Successful post
- **WHEN** a visitor fills name "An", division "K65", content "Hello!" and submits
- **THEN** a new message is stored, the pop-up closes, a success confirmation is shown, and the new note appears at the top of the board without a full page reload

#### Scenario: Visible to others
- **WHEN** another visitor loads `/messages` after a successful post
- **THEN** the new note is shown

### Requirement: Server assigns message identity
The system SHALL generate the message `id` as a new UUID and store it under the key `message:<id>` with a server-set creation timestamp. Client-supplied `id`, key, or timestamp values SHALL be ignored.

#### Scenario: Stored key format
- **WHEN** a message is posted
- **THEN** the stored item key is `message:<id>`, where `<id>` is a UUID equal to the item's `id` attribute

### Requirement: Submitted messages are validated
The system SHALL validate submissions on the server (and MAY also validate in the browser). `name`, `division`, and `content` are required after trimming. `name` and `division` SHALL be at most 80 characters, `content` at most 2000 characters, and `media_url`, if provided, SHALL be an absolute `http` or `https` URL.

#### Scenario: Missing required field
- **WHEN** a visitor submits with an empty content field
- **THEN** nothing is stored, the pop-up stays open, the field shows an error, and the other entered values are preserved

#### Scenario: Invalid image URL
- **WHEN** a visitor enters `javascript:alert(1)` as the image URL
- **THEN** nothing is stored and the image URL field shows an error

#### Scenario: Too long
- **WHEN** content exceeds 2000 characters
- **THEN** nothing is stored and a length error is shown

### Requirement: Basic spam deterrent
The form SHALL include a hidden honeypot field. A submission with the honeypot filled SHALL NOT be stored, and SHALL receive the same response as a successful post.

#### Scenario: Bot fills honeypot
- **WHEN** a submission arrives with the honeypot field non-empty
- **THEN** no message is stored

### Requirement: Posting failure is reported
If storing the message fails, the system SHALL keep the pop-up open with the visitor's input intact and show a retryable error.

#### Scenario: DynamoDB write fails
- **WHEN** the data store rejects the write
- **THEN** an error message is shown in the pop-up and the entered values remain
