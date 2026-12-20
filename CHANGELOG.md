# Changelog

This file records changes from the introduction of this changelog onward. Earlier changes are available in the [Git history](https://github.com/entering5824/character-counter/commits/main/).

## [Unreleased]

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
