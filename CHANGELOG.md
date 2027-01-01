# Changelog

All notable changes to `agent-web-ranker` are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.2] - 2027-01-01

### Added
- CLI `bin` entrypoint (`agent-web-ranker`), npm `files` allowlist, `publishConfig`, automated `.github/workflows/publish-npm.yml` (provenance/OIDC), and 1280x640 `docs/social-preview.png`.

## [1.1.1] - 2027-01-01

### Changed
- Standardized full Apache License 2.0 text (`LICENSE`) and added `NOTICE` attribution.
- Added `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, GitHub issue forms, pull request template, and complete `package.json` metadata.

## [1.1.0] - 2027-01-01

### Added
- Zero-dependency 50-point site auditor (`audit-site.mjs`), 10-leaderboard checker (`check-leaderboards.mjs`), HTML/JSON report generator (`report.mjs`), manifest scaffolder (`scaffold-manifests.mjs`), and IndexNow pinger (`ping-indexnow.mjs`).
- Coding-agent skill bundle (`skills/agent-web-ranker/SKILL.md`) covering Waves 1 through 5 for technical SEO, AI search engines, and AI-agent readiness leaderboards.
- Adaptive light/dark scorecard visuals in `README.md`, CI syntax/manifest validation, `CODEOWNERS`, `SECURITY.md`, automated version/changelog guard, and release workflow.
