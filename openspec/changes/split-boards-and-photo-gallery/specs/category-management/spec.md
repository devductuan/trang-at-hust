# Spec Delta

## Purpose

Defines the categories that messages belong to, and lets the site admin create, rename, reword, and delete them without a code change.

## ADDED Requirements

### Requirement: Built-in categories always exist
The system SHALL always provide three categories: `memories` (board, shown on the homepage), `children` (board), and `photographs` (gallery). They SHALL be available with default names even when no category has been stored, and SHALL NOT be deletable.

#### Scenario: Nothing stored yet
- **WHEN** the site runs against a table with no category records
- **THEN** the homepage, `/children`, and `/photographs` all work and all three categories can be chosen in the admin area

#### Scenario: Delete a built-in category
- **WHEN** a request tries to delete `children`
- **THEN** it is refused and the category remains

### Requirement: Admin can create a category
An admin SHALL be able to create a category by giving a name and choosing a style, board or gallery. The category SHALL immediately have its own public page and navigation link, and visitors SHALL be able to post there.

#### Scenario: Create a board
- **WHEN** an admin creates a board named "Bạn bè"
- **THEN** "Bạn bè" appears in the navigation bar, its page at `/ban-be` shows an empty board with a call-to-action, and it can be chosen when moving messages

#### Scenario: Create a gallery
- **WHEN** an admin creates a gallery and a visitor posts two photos on its page
- **THEN** both photos appear in that gallery

### Requirement: Category names are validated
A category name SHALL be required after trimming, be at most 60 characters, and differ from every other category name regardless of letter case.

#### Scenario: Duplicate name
- **WHEN** an admin creates "bạn bè" while "Bạn bè" exists
- **THEN** nothing is created and an error explains that the name is in use

### Requirement: Category addresses are generated and permanent
The system SHALL derive a new category's page address from its name, using lowercase unaccented letters, digits, and hyphens. The address SHALL be unique, SHALL NOT match an address the site already uses, and SHALL NOT change when the category is renamed.

#### Scenario: Address already used by the site
- **WHEN** an admin creates a category named "Admin"
- **THEN** it gets a different free address, such as `/admin-2`, and `/admin` still opens the admin area

#### Scenario: Rename keeps the address
- **WHEN** an admin renames "Bạn bè" to "Bạn học"
- **THEN** the page stays at `/ban-be` and the navigation shows "Bạn học"

### Requirement: Admin can rename any category
An admin SHALL be able to rename any category, including built-in ones. The new name SHALL appear in the navigation bar, as the title of the category's page (except the homepage, which shows the site title), and in the admin area.

#### Scenario: Rename a built-in category
- **WHEN** an admin renames `children`
- **THEN** its navigation link and the admin dropdowns show the new name, and its messages are unaffected

### Requirement: Admin can edit each category page's wording
Each category SHALL have its own editable introduction, picture (except the homepage, which uses the cover image from the settings), and scroll button (these three not for `photographs`, which has no introduction), board heading, small heading line, call-to-action texts, empty notice and its button, success message, and form title. A blank value SHALL restore the default, except that a blank introduction SHALL hide it.

#### Scenario: Different wording per page
- **WHEN** an admin changes the empty notice of `children`
- **THEN** the new text appears on `/children` only

### Requirement: Admin can delete an empty category
An admin SHALL be able to delete a category they created, after confirming, only when it has no messages.

#### Scenario: Category has messages
- **WHEN** an admin tries to delete a category that has messages
- **THEN** it is refused with an explanation to move or delete them first

#### Scenario: Empty category
- **WHEN** an admin confirms deletion of an empty category
- **THEN** its navigation link disappears and its address returns the 404 page

### Requirement: Category changes require an admin session
Creating, renaming, rewording, and deleting categories SHALL each be refused by the server without a valid admin session.

#### Scenario: Forged request
- **WHEN** a create request arrives without a valid admin session
- **THEN** it is refused and no category is created
