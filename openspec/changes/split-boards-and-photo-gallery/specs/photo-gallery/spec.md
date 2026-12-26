# Spec Delta

## Purpose

Provides public photo gallery pages: Ảnh của Trang, which gathers photos of Trang from all messages, and any gallery an admin creates. Visitors can post photos to them directly.

## ADDED Requirements

### Requirement: Gallery shows selected images
The page `/photographs` SHALL show every image whose `is_separated` is true, whatever its message's category, and every image of a `photographs` message. Each image SHALL appear once per message image. Images SHALL be ordered by message, newest first, keeping their order within a message.

#### Scenario: Flagged image on another board
- **WHEN** a `children` message has two images and only the second has `is_separated` true
- **THEN** the gallery shows the second image and not the first

#### Scenario: Image of a photographs message
- **WHEN** a `photographs` message has an image whose `is_separated` is false
- **THEN** the gallery shows that image

#### Scenario: Nothing to show
- **WHEN** no image qualifies
- **THEN** the page shows an empty-state notice with the call-to-action to post a photo

### Requirement: Other galleries show only their own images
A gallery category created by an admin SHALL show every image of its own messages and no others. Setting `is_separated` SHALL add an image to `/photographs` only.

#### Scenario: Flagged image elsewhere
- **WHEN** a `children` message has an image with `is_separated` true and a gallery "Kỷ yếu" exists
- **THEN** the image appears on `/photographs` and not on the "Kỷ yếu" page

### Requirement: Gallery messages do not appear on boards
A message in a gallery category SHALL NOT appear as a sticky note on any board.

#### Scenario: Photo post
- **WHEN** a visitor posts a photo from `/photographs`
- **THEN** its images appear in the gallery and no sticky note for it appears on either board

### Requirement: Gallery items show their context
Each gallery item SHALL show the image and its caption when present. Opening an item SHALL show the larger image, its caption, and the message's author name, division, date, and content. An image that fails to load SHALL NOT leave a broken-image icon.

#### Scenario: Open a photo
- **WHEN** a visitor opens a gallery item
- **THEN** a dismissible dialog shows that image enlarged with its caption, author, division, date, and message

#### Scenario: No caption
- **WHEN** an image has no caption
- **THEN** the item is shown without an empty caption area and still has descriptive alternative text

### Requirement: Visitors can post photos directly
Each gallery page SHALL let any visitor post a message to its category using the same fields and validation as the boards, except that at least one image is required. Every image posted from `/photographs` SHALL be stored with `is_separated` true.

#### Scenario: Successful photo post
- **WHEN** a visitor submits a valid form with two images on `/photographs`
- **THEN** both images appear at the start of the gallery without a full page reload

#### Scenario: No image
- **WHEN** a visitor submits a gallery form without an image
- **THEN** nothing is stored, the form stays open, and an error asks for at least one image

### Requirement: Gallery is responsive
The gallery SHALL be usable without horizontal page scrolling from 320px width upward and SHALL show more columns on wider screens, with at least three at 1280px.

#### Scenario: Phone and desktop
- **WHEN** the gallery is viewed at 320px and then at 1280px width
- **THEN** it fits without horizontal scrolling at 320px and shows at least three columns at 1280px
