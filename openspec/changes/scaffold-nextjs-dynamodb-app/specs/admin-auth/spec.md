# Spec Delta

## Purpose

Protects the admin area and all admin write operations behind a single hardcoded password so only the site operator can change site content.

## ADDED Requirements

### Requirement: Admin area requires the password
The system SHALL require visitors to enter the password before showing any admin content at `/admin`. The password SHALL be the hardcoded value `123456`.

#### Scenario: Visit without session
- **WHEN** a visitor without an admin session requests `/admin`
- **THEN** a password form is shown and no settings data or edit form is displayed

### Requirement: Correct password grants a session
The system SHALL start an admin session when the submitted password equals `123456`, stored in an HTTP-only cookie, and SHALL then show the admin page.

#### Scenario: Correct password
- **WHEN** a visitor submits `123456`
- **THEN** an HTTP-only session cookie is set and the admin settings form is displayed

#### Scenario: Session persists
- **WHEN** a visitor with a valid admin session reloads `/admin`
- **THEN** the admin settings form is shown without asking for the password again

### Requirement: Wrong password is rejected
The system SHALL reject any submitted password other than `123456`, show an error message, and SHALL NOT set a session.

#### Scenario: Wrong password
- **WHEN** a visitor submits `000000`
- **THEN** an "incorrect password" message is shown and no admin session cookie is set

### Requirement: Admin can log out
The system SHALL provide a logout action that ends the admin session.

#### Scenario: Logout
- **WHEN** an authenticated admin triggers logout
- **THEN** the session cookie is cleared and subsequent requests to `/admin` show the password form

### Requirement: Write operations verify the session server-side
The system SHALL verify the admin session on the server for every admin write operation, independent of what the page displays.

#### Scenario: Forged request without session
- **WHEN** a request to an admin write operation arrives without a valid session cookie
- **THEN** the operation is refused and no data is changed

#### Scenario: Forged cookie value
- **WHEN** a request carries an admin session cookie whose value was not issued by the server
- **THEN** the request is treated as unauthenticated
