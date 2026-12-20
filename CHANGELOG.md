# Changelog

This file records changes from the introduction of this changelog onward. Earlier changes are available in the [Git history](https://github.com/entering5824/character-counter/commits/main/).

## [Unreleased]

### Added

- Transactional pull events, paginated account history and a repeatable migration.
- Expiring mutation receipts and owner-scoped OBS updates over SSE with polling fallback.
- Backup schema 5 with event and receipt collections.
- Indonesian, Thai, Simplified Chinese, Japanese and Korean language options.
- Shared game definitions, a disabled sample game and a MongoDB validator sync command.
- Personal JSON export, confirmed account deletion, privacy and terms pages, asset takedown instructions and optional hosting support.

## [0.1.0] - 2026-12-20

### Added

- Daily encrypted backup workflow with an isolated MongoDB restore drill.
- Staging database and bucket checks, LCOV artifacts and weekly Dependabot updates.

### Changed

- Read images exclusively from gachaCharacterCounter. Archives include the entire bucket.
- Require a valid scrypt credential for all password logins.

### Removed

- The alternate backend, plaintext credential upgrades and one-time image migration tools.

### Documentation

- Reworked the project overview in English and Vietnamese.
- Added product branding, screenshots, live app and video demo links.
- Added installation, architecture, testing, contribution and security guides.
