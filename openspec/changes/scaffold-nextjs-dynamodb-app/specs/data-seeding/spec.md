# Spec Delta

## Purpose

Provides Node-runnable scripts that provision the project's DynamoDB table and fill it with initial settings and sample messages for development.

## ADDED Requirements

### Requirement: Table creation script
The project SHALL provide a script runnable with Node that creates the configured DynamoDB table when it does not exist, and exits successfully without changes when it already exists.

#### Scenario: Table missing
- **WHEN** the create-table script runs and the table does not exist
- **THEN** the table is created, the script waits until it is active, and exits with code 0

#### Scenario: Table already exists
- **WHEN** the create-table script runs and the table already exists
- **THEN** the script reports that the table exists and exits with code 0 without modifying it

### Requirement: Seed script
The project SHALL provide a script runnable with Node that writes one `admin:settings` item and a set of sample `message:<uuid>` items matching the documented data structure.

#### Scenario: Seeding an empty table
- **WHEN** the seed script runs against an existing empty table
- **THEN** the table contains an `admin:settings` item (with `page_title`, `logo_url`, `hero_image_url`, `introduction`, and `footer_text`) and at least three message items, each message having `id`, `name`, `division`, `content`, and a creation timestamp

#### Scenario: Seeded message keys
- **WHEN** the seed script writes a message
- **THEN** the item key is `message:<id>` where `<id>` is a UUID equal to the item's `id` attribute

### Requirement: Seeding is safe to re-run
Re-running the seed script SHALL NOT create duplicate sample messages and SHALL NOT fail.

#### Scenario: Second run
- **WHEN** the seed script runs twice in a row
- **THEN** the number of message items after the second run equals the number after the first run

### Requirement: Scripts use shared configuration
The scripts SHALL read the table name, region, credentials, and optional endpoint from the same environment variables as the web app, and SHALL exit with a non-zero code and a readable error when the configuration is missing or DynamoDB is unreachable.

#### Scenario: Missing configuration
- **WHEN** a script runs without a table name configured
- **THEN** it prints which variable is missing and exits with a non-zero code

#### Scenario: Local endpoint
- **WHEN** the endpoint variable points to a DynamoDB Local instance
- **THEN** the scripts operate against that instance instead of AWS
