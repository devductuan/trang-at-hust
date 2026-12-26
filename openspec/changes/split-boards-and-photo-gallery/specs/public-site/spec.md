# Spec Delta

## ADDED Requirements

### Requirement: Old board address no longer exists
The system SHALL NOT serve a page or a redirect at `/messages`, and no page SHALL link to it.

#### Scenario: Old link
- **WHEN** a visitor opens a previously shared `/messages` link
- **THEN** the site's "page not found" page is returned with HTTP 404, with its link to the homepage

### Requirement: Each category has a public page
Every category other than `memories` SHALL have a page at `/<category id>` in its chosen style. An address that matches no category or other page SHALL return the 404 page.

#### Scenario: Unknown address
- **WHEN** a visitor opens `/khong-co`
- **THEN** the 404 page is returned with HTTP 404

#### Scenario: Homepage category
- **WHEN** a visitor opens `/memories`
- **THEN** the 404 page is returned, because that category is shown at `/`

### Requirement: Category pages have their own introduction
Every category page except `/photographs`, including the homepage and pages of categories an admin created, SHALL show a title, that category's introduction rendered as markdown, and a button above its messages or photos. Activating the button SHALL scroll down to them. A blank introduction SHALL be omitted. A picture SHALL show beside the introduction in the same layout as the homepage's cover image: the category's own picture, or the homepage's cover image when it has none.

#### Scenario: Category without its own picture
- **WHEN** a visitor opens the page of a category with no picture set
- **THEN** the homepage's cover image shows beside the introduction

#### Scenario: Scroll to the board
- **WHEN** a visitor activates the button under a page's introduction
- **THEN** the page scrolls to that page's messages or photos, with their heading visible below the header

#### Scenario: Photographs page has no introduction
- **WHEN** a visitor opens `/photographs`
- **THEN** the page starts with the category's name as its title and the photos, without an introduction, picture, or scroll button

#### Scenario: Existing introduction moves to the children page
- **WHEN** an introduction was saved in the site settings before this change
- **THEN** it shows on `/children` and no longer on the homepage

## MODIFIED Requirements

### Requirement: Public pages are accessible without authentication
The system SHALL serve the public pages `/` (Nhớ về Trang, the homepage), `/children` (Gửi Thiên Anh, Tú Anh), `/photographs` (Ảnh của Trang), and the page of every category an admin creates to any visitor without requiring a password.

#### Scenario: Anonymous visit to Home
- **WHEN** a visitor with no session requests `/`
- **THEN** the homepage is returned with HTTP 200

#### Scenario: Anonymous visit to Messages
- **WHEN** a visitor with no session requests `/children`
- **THEN** the "Gửi Thiên Anh, Tú Anh" board is returned with HTTP 200

#### Scenario: Anonymous visit to Photographs
- **WHEN** a visitor with no session requests `/photographs`
- **THEN** the gallery is returned with HTTP 200

### Requirement: Header provides navigation between public pages
The header SHALL contain a navigation link to every category page, with `/children` and `/photographs` first and then the categories an admin created, oldest first. It SHALL link the site title to the homepage, and SHALL visually indicate the link for the current page.

#### Scenario: Navigate to Messages
- **WHEN** a visitor on the homepage activates "Gửi Thiên Anh, Tú Anh" in the header
- **THEN** `/children` is shown and its header link is marked as current

#### Scenario: Navigate to Photographs
- **WHEN** a visitor activates "Ảnh của Trang" in the header
- **THEN** `/photographs` is shown and its header link is marked as current

#### Scenario: Many categories on a phone
- **WHEN** an admin has created five categories and a visitor opens a page at 320px width
- **THEN** every link can be reached, and the page itself does not scroll horizontally

#### Scenario: Navigate back to Home
- **WHEN** a visitor on a subpage activates the site title
- **THEN** the homepage is shown and neither navigation link is marked as current

### Requirement: Home shows title, hero image, and introduction
The homepage SHALL display the `page_title` as its main heading, the image from `hero_image_url` with descriptive alt text, and its own introduction rendered as markdown, followed by the `memories` message board. When `hero_image_url` is empty, the page SHALL omit the image without a broken image.

#### Scenario: Hero image configured
- **WHEN** `hero_image_url` is set and a visitor opens `/`
- **THEN** the page shows the hero image along with the title and introduction, and the memories board below them

#### Scenario: Hero image missing
- **WHEN** `hero_image_url` is empty
- **THEN** the page shows the title, introduction, and memories board, and no hero image element
