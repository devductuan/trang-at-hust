# Spec Delta

## Purpose

Lets the site admin maintain messages after visitors post them: find them by category, edit them, delete them, and move them to the category where they belong.

## ADDED Requirements

### Requirement: Admin can list messages by category
The admin message page SHALL list all messages newest first, show each message's category, and allow filtering to one category with the number of messages in each.

#### Scenario: Filter
- **WHEN** an admin selects the `memories` filter
- **THEN** only `memories` messages are listed

### Requirement: Admin can edit a message
An admin SHALL be able to change a message's name, division, content, and images, including each image's caption and `is_separated` flag, under the same validation as visitor posts. The message's id and creation time SHALL NOT change.

#### Scenario: Remove an image from the gallery
- **WHEN** an admin clears `is_separated` on an image of a `children` message and saves
- **THEN** the image no longer appears in the gallery and still appears on its message

#### Scenario: Edit a legacy message
- **WHEN** an admin edits and saves a message that only had a `media_url`
- **THEN** its image is kept, and its caption and gallery flag are saved

#### Scenario: Last image of a gallery message
- **WHEN** an admin removes every image from a message in a gallery category and saves
- **THEN** the change is rejected with an error and the message is unchanged

### Requirement: Admin can move a message to another category
An admin SHALL be able to choose a message's category from a dropdown of all existing categories, without editing its other fields. The message SHALL then appear only where its new category belongs, and its images' `is_separated` flags SHALL stay as they were.

#### Scenario: Move between boards
- **WHEN** an admin moves a message from `children` to `memories`
- **THEN** it appears on the homepage board and no longer on `/children`

#### Scenario: Move to a category created by the admin
- **WHEN** an admin creates a board and opens the message list
- **THEN** the dropdown offers it, and a message moved there appears on its page

#### Scenario: Move into a gallery without an image
- **WHEN** an admin tries to move a message with no images to a gallery category
- **THEN** the move is rejected with an explanation and the category is unchanged

#### Scenario: Message already deleted
- **WHEN** an admin moves a message that no longer exists
- **THEN** an error says so and no message is created

### Requirement: Admin can delete a message
An admin SHALL be able to permanently delete a message after confirming. Deleting it SHALL remove its note and all its images from every public page.

#### Scenario: Delete
- **WHEN** an admin confirms deletion of a message with a gallery image
- **THEN** neither the message nor the image appears on any public page

### Requirement: Unused uploads are removed
When a message is deleted, or an edit drops an image, the uploaded files no longer used by that message SHALL be deleted from storage. Externally linked images SHALL NOT be touched.

#### Scenario: One of two uploads removed
- **WHEN** an admin removes one of a message's two uploaded images and saves
- **THEN** only the removed image's file is deleted from storage

### Requirement: Message management requires an admin session
Listing in the admin area, editing, moving, and deleting SHALL each be refused by the server without a valid admin session.

#### Scenario: Forged move request
- **WHEN** a move request arrives without a valid admin session
- **THEN** it is refused and the message is unchanged
