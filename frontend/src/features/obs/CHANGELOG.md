# OBS overlay refactor

## Changes
- Removed unreachable legacy GI column tuning and refinement: GI columns already return through GiV3CompactOverlay. Horizontal GI pair coordinates remain identical.
- Memoized both overlay roots using React.memo; stabilized the empty standard roster reference to allow skipping unchanged poll-driven renders.
- Moved GI comet CSS from repeated inline SVG style elements to one imported stylesheet; paused comet animation outside live/full-motion mode.
- Prevented counter animations outside live connection state for all games.
- Removed redundant compact unowned filter declaration.
- Adjusted high-luck rate colors for four games and added a short opacity-only entry animation, gated by full motion, live connection and reduced-motion preference. Existing material effects retained.
- Preserved V13 SVG byte-for-byte, URL contracts and exported geometry helpers.

## Validation
- 39/39 geometry/layout/URL tests passed on Node 22.16.0.
- obsPulls.test.mjs blocked by missing shared/counters/customCounters.js (also blocked in original archive).
- All JS/JSX source files parsed using TypeScript parser. No unused-local diagnostics reported by the available JS static check; not a full lint/typecheck.
- V13 SHA-256: 99e1609880f267cd9649bb878d012452e2c270835fbe119af3e5badb07c4b9c6 (unchanged).

## Limitations
No package manifest, shared modules, assets or build configuration supplied. No production build, browser screenshots, OBS FPS benchmark or visual parity verification performed. Visual changes are conservative and need in-project review. Public exports retained because external consumers cannot be audited. No repository deployment performed.

## V13 color pass
- Rebalanced celestial background and runtime champagne metal palette. No geometry changes.

## GI Celestial Refinement
- Align GI stat bevel, inlay, compact theme and Broadcast sea gradient with V13 champagne and celestial blue.
- Preserve native V13 metal in high luck; standard badge receives a rim accent instead of a solid metal face.
- Keep high luck enamel blue and reduce engraving opacity.
- Remove GI stat text glow and soften unowned portrait dimming.
- SVG geometry and layout unchanged. No new animation or filter layers.
- Geometry/layout/URL tests run locally; full app build and OBS visual validation require the complete repository.

## GI readability
Larger compact stats, expanded stat panel, larger portrait and equipment counters, bold sans-serif UI text, larger broadcast header and card text. SVG asset unchanged. Runtime OBS visual validation pending.

## GI Celestial High Luck
- GI-only displayed-rate tiers: >70, >=85, 100; static rim and moving specular trace on original V13 outer metal contour.
- CSS entry (2.5s) and sustained orbit (9/7/5s); no polling-triggered React state, no filters. Light, disabled motion, reduced motion and non-live connections use static rim. Reconnection or card remount may replay entry; tier changes may retime orbit.
- Removed overlapping legacy GI gilding and GI rate opacity reveal. Other game effects retained.
- 40 unit tests passed (including threshold test); 29 JS/JSX files parsed. Full build and OBS visual/FPS validation unavailable in partial source archive. Effects are limited to V13 limited-character cards, not a whole-stage sweep.

## GI High Luck 150% visual boost
- V13 accent stroke widths and moving dash lengths increased 1.5x; opacity capped at 1.
- Added static and entry traces to existing Compact stat and Broadcast outer contours. No artwork overlay, new filters or timers.
- Existing animation gates and thresholds retained. Visual intensity is a design target, not a measured luminance increase.

## GI Full badge refinement
- Full-only centered beveled insignia for limited, weapon and standard counts; explicit dimensions instead of shared 1.5x badge scaling.
- Dark opaque inlay, distinct weapon rim, fitted high-contrast numeric ink. Compact and V13 source unchanged.
- Geometry/layout/URL/luck tests pass; browser/OBS visual validation unavailable in partial source archive.

## GI Compact 2 Column — Teyvat inlay
- Added static original domain-gate tracery, wish compass and constellation ornament behind GiV3Stats only. No layout or text changes.
