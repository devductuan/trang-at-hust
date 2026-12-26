# Spec Delta

## ADDED Requirements

### Requirement: Every message belongs to one category
Each message SHALL belong to exactly one existing category. A new message SHALL take the category of the page it was posted from. A stored message whose category is missing or no longer exists SHALL be treated as `children`.

#### Scenario: Category from the page
- **WHEN** a visitor posts a message from the homepage board
- **THEN** the message is stored with category `memories`

#### Scenario: Message from before categories existed
- **WHEN** a stored message has no category
- **THEN** it appears on the `children` board and on no other board

#### Scenario: Invalid category submitted
- **WHEN** a submission arrives with a category that does not exist
- **THEN** nothing is stored and an error is returned

### Requirement: Messages can carry several images
A message SHALL accept up to 5 images, each added by uploading a file or pasting a link. Each image SHALL have an optional caption and a flag, `is_separated`, for also showing it in Ảnh của Trang. The flag SHALL be off by default, except on the `photographs` form, which does not offer it. Empty link fields SHALL be ignored.

#### Scenario: Two images with captions
- **WHEN** a visitor adds two images, captions the first, and submits
- **THEN** the message is stored with both images in the order added and the caption on the first

#### Scenario: Limit reached
- **WHEN** the form already holds 5 images
- **THEN** the visitor cannot add another

#### Scenario: Visitor flags an image for the gallery
- **WHEN** a visitor ticks "also show in Ảnh của Trang" on one image and posts
- **THEN** only that image is stored with `is_separated` true, and it still appears on the message

### Requirement: Visitors can select several photos at once
The form SHALL let a visitor choose several photo files in one selection, show each with its own preview and progress, and let them remove any one. Submitting SHALL wait until every upload has finished or been removed.

#### Scenario: Five photos in one selection
- **WHEN** a visitor selects 5 photos at once and posts
- **THEN** all 5 are uploaded and stored on the message in the order selected

#### Scenario: Selecting more than fit
- **WHEN** a form already holding 3 images receives a selection of 4 photos
- **THEN** the first 2 are added and a notice explains that the limit is 5 images

#### Scenario: One upload fails
- **WHEN** one of three selected photos fails to upload
- **THEN** the other two are kept, and the failed one shows an error with options to retry or remove it

### Requirement: Visitor uploads are rate limited
Each visitor, identified by IP address, SHALL be able to upload at most 30 images per 10 minutes and 150 per day. Admin uploads SHALL NOT be limited.

#### Scenario: Over the limit
- **WHEN** a visitor attempts a 31st upload within 10 minutes
- **THEN** it is refused with a message saying when to try again, and images already uploaded are kept

### Requirement: Messages with a single legacy image keep working
A stored message that has a `media_url` and no image list SHALL be shown as having one image with that URL, no caption, and `is_separated` false.

#### Scenario: Legacy image
- **WHEN** a message stored before this change with a `media_url` is displayed
- **THEN** its image appears on the note and does not appear in the gallery

## MODIFIED Requirements

### Requirement: Messages are shown as sticky notes
Each board page SHALL display every message of its category, with `memories` on the homepage, as a sticky-note card showing the author `name`, `division`, an excerpt of the `content`, and the first image when present. Opening a note SHALL show the full markdown-rendered content and all images with their captions. Notes SHALL be ordered newest first.

#### Scenario: Messages present
- **WHEN** the table contains messages in several categories and a visitor opens `/children`
- **THEN** only `children` messages appear, each as a sticky note with its name, division, and content excerpt, newest first

#### Scenario: Message without media
- **WHEN** a message has no images
- **THEN** its note is displayed without an image element

#### Scenario: Message with several images
- **WHEN** a message has three images
- **THEN** its note shows the first image and indicates that there are two more, and opening it shows all three with their captions

#### Scenario: No messages
- **WHEN** a board's category contains no messages
- **THEN** the board shows an empty-state notice inviting the visitor to post the first message, plus the call-to-action

### Requirement: Note grid is responsive
The note grid SHALL show one column on narrow phones and SHALL increase the number of columns as the viewport widens (at least two on tablet widths and at least three on desktop widths).

#### Scenario: Phone layout
- **WHEN** `/` or `/children` is viewed at 375px width
- **THEN** notes are stacked in a single column with no horizontal scrolling

#### Scenario: Desktop layout
- **WHEN** `/` or `/children` is viewed at 1280px width
- **THEN** notes are arranged in three or more columns

### Requirement: Call-to-action opens a pop-up form
Each board and gallery page SHALL show a prominent call-to-action for posting that stays easy to reach on mobile. Activating it SHALL open a modal pop-up containing the new-message form for that page's category.

#### Scenario: Open the form
- **WHEN** a visitor activates the call-to-action
- **THEN** a modal pop-up with the form opens and focus moves to its first field

#### Scenario: Mobile presentation
- **WHEN** the pop-up opens on a viewport narrower than 640px
- **THEN** it fills the screen (or slides up as a full-width sheet) and its fields and buttons remain usable with the on-screen keyboard open

### Requirement: Visitors can post a message without logging in
The form SHALL collect `name`, `division`, `content` (markdown), and optional images. Submitting a valid form SHALL store a new message without requiring an admin session. The message SHALL be visible to all visitors immediately, with no moderation.

#### Scenario: Successful post
- **WHEN** a visitor on `/children` fills name "An", division "K65", content "Hello!" and submits
- **THEN** a new `children` message is stored, the pop-up closes, a success confirmation is shown, and the new note appears at the top of that board without a full page reload

#### Scenario: Visible to others
- **WHEN** another visitor loads the same board after a successful post
- **THEN** the new note is shown

### Requirement: Submitted messages are validated
The system SHALL validate submissions on the server (and MAY also validate in the browser). `name`, `division`, and `content` are required after trimming. `name` and `division` SHALL be at most 80 characters, `content` at most 5000 characters, and each image caption at most 200 characters. A message SHALL have at most 5 images, and each image SHALL be an absolute `http` or `https` URL or an image uploaded through the site.

#### Scenario: Missing required field
- **WHEN** a visitor submits with an empty content field
- **THEN** nothing is stored, the pop-up stays open, the field shows an error, and the other entered values, including images and captions, are preserved

#### Scenario: Invalid image URL
- **WHEN** a visitor enters `javascript:alert(1)` as an image link
- **THEN** nothing is stored and that image shows an error

#### Scenario: Too long
- **WHEN** content exceeds 5000 characters or a caption exceeds 200 characters
- **THEN** nothing is stored and a length error is shown on the field concerned

#### Scenario: Too many images
- **WHEN** a submission arrives with 6 images
- **THEN** nothing is stored and an error is returned
