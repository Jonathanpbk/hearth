# Changelog

All notable Hearth changes are recorded in this file.

## [1.1.3] - 2026-12-05

### Changed

- Updated the Dreo Fan card to the renamed Home Assistant entities (`fan.living_room_fan`, `switch.living_room_fan_*` and `input_*.living_room_fan_*`).

## [1.1.2] - 2026-12-04

### Fixed

- Started MSE camera streams as soon as the first frames arrive, and skipped to the first buffered frame, removing a multi-second black screen on H.265 cameras.

### Security

- Updated React Router to 7.18.7 and Vitest to 5.1.2 to clear newly published security advisories.

## [1.1.1] - 2026-09-08

### Fixed

- Updated dual-mode Light card tints immediately when switching from RGB colour to colour temperature.

## [1.1.0] - 2026-09-08

### Added

- Added direct brightness dragging with paused-movement updates on Light cards.
- Added one-second hold controls for brightness, colour temperature, RGB colour, and five entity-scoped colour presets.

### Changed

- Replaced the Light card flip interface with a single-sided brightness fill and gesture-safe touch controls.

## [1.0.3] - 2026-09-08

### Removed

- Removed the standalone Switch, Script, Scene, and Weather card types from dashboard editing and production bundles.
- Migrated retired cards out of saved dashboards while preserving every supported card and layout position.

## [1.0.2] - 2026-09-08

### Fixed

- Prevented service-worker activation from reloading an open Safari or installed iPhone dashboard.
- Added a persistent circuit breaker which stops repeated automatic PWA recovery while preserving manual updates.

## [1.0.1] - 2026-09-08

### Fixed

- Stopped repeated Home Assistant connection replacement from causing a reconnect loop in Safari and the installed iPhone PWA.
- Stabilized the clock and weather card on narrow screens and reduced clock rendering to one update per minute.

## [1.0.0] - 2026-09-07

### Added

- Home Assistant dashboard cards for lights, switches, scenes, scripts, sensors, weather, and Dreo fans.
- Secure camera overlays with MSE playback and reconnect recovery.
- PWA update controls, offline recovery, runtime diagnostics, wake-lock support, and auto-dimming.
- Dashboard editing with fixed-card placement, undo, delete confirmation, and cancel-safe drafts.
- Versioned settings backups with import previews and automatic pre-import recovery exports.
- Automated unit, source, browser, dependency, production-container, and security checks.

### Changed

- Split large routes, edit controls, widgets, and sensor charts into on-demand bundles.
- Hardened service-state handling, reconnect behavior, touch controls, keyboard focus, and tablet display lifecycle behavior.
- Added a validated Unraid deployment flow with test containers and automatic rollback.

### Security

- Removed Home Assistant tokens from new backup exports and diagnostic reports.
- Added Content Security Policy, permissions, referrer, content-type, and frame protections.
- Removed external font requests from the application shell.

[1.1.1]: https://github.com/Jonathanpbk/hearth/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/Jonathanpbk/hearth/compare/v1.0.3...v1.1.0
[1.0.3]: https://github.com/Jonathanpbk/hearth/compare/v1.0.2...v1.0.3
[1.0.2]: https://github.com/Jonathanpbk/hearth/compare/v1.0.1...v1.0.2
[1.0.1]: https://github.com/Jonathanpbk/hearth/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/Jonathanpbk/hearth/releases/tag/v1.0.0
