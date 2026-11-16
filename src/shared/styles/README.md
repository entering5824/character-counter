# Design system contract

`design-tokens.css` is the single source for shared visual decisions.

## Token layers

- `--cc-color-*`: canonical canvas, surface, border, text, accent and semantic colors.
- `--cc-font-*`: UI/display families, type sizes and weights.
- `--cc-space-*`: spacing scale.
- `--cc-radius-*`: control and surface radii.
- `--cc-control-height-*`: shared interactive control heights.
- `--cc-focus-*`: keyboard focus treatment.
- `--cc-motion-*` and `--cc-ease-*`: interaction timing.

`--cc-*` legacy aliases remain available for existing page styles. New shared
components should use canonical tokens. Feature-specific systems such as
`--asi2-*` and `--obs-*` are reserved for their owning feature.

Shared controls use the `cc-ui-*`, `cc-button-*`, `cc-setting-action`,
`cc-input`, and `cc-dialog-*` contracts defined in `src/index.css`.

## Dashboard, Admin and OBS contract

- Game accent and background metadata live in `shared/lib/games/ui.js`; Admin
  and OBS consume the same game values. Game-specific OBS styles may add
  ornament, but WIN and LOSE use `--cc-status-win` and `--cc-status-lose`.
- The Dashboard main counter actions use `--cc-touch-target` (44 CSS px).
  Core labels target at least 12 CSS px. Essential OBS labels and counts
  target at least `--cc-obs-min-readable-size` (12 CSS px in the browser
  source), with 1280×720 or larger recommended for a dense roster.
- OBS uses a bottom-centred anchor and a maximum width of
  `--cc-obs-max-width`; its source margins are set by `.obs-page`. Extremely
  short or narrow OBS sources may scale the whole HUD, so a 12 px label in the
  source must not be assumed to remain 12 pixels after resizing in a scene.
- Normal text should reach 4.5:1 and large text or meaningful UI boundaries
  3:1 against their rendered backgrounds. Background art must be checked
  through the glass layer; a token comparison alone is not a full audit.
- Truncated character and equipment names expose the full value in `title`;
  the full name also remains in the accessible control name where applicable.
  `CachedImage` is the shared image primitive and distinguishes a missing URL
  (`fallback`) from a failed URL (`error`), while showing initials for both.
- `node scripts/e2e-local.mjs` uses only an in-memory API fixture. It checks
  rapid writes, game-switch hydration, reset scopes, image states, and
  2/4/10/32-character layouts. It does not verify live services or every
  possible viewport, contrast combination, or concurrent client.
