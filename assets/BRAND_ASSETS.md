# NestShield visual identity

A folded **N** becomes a shield. Two broad surfaces and one diagonal opening express controlled traffic and protection as a single mark.

The identity uses a coral symbol, ink typography and a warm off-white surface. The social card adds a shallow metal rendering of the same geometry. Its message is **Calm under pressure.**

## Production assets

| File | Size | Use |
| --- | --- | --- |
| [logo.svg](logo.svg) | 512 × 512 view, scalable | Primary symbol; two vector paths; transparent |
| [logo.png](logo.png) | 1024 × 1024 | High-resolution transparent symbol |
| [logo-compact.svg](logo-compact.svg) | 560 × 128 | Horizontal wordmark on light backgrounds |
| [logo-compact-dark.svg](logo-compact-dark.svg) | 560 × 128 | Horizontal wordmark on dark backgrounds |
| [favicon.svg](favicon.svg) | 32 × 32 view, scalable | Symbol with tighter optical framing |
| [favicon.png](favicon.png) | 32 × 32 | Transparent favicon fallback |
| [social-preview.svg](social-preview.svg) | 1280 × 640 | Self-contained social composition |
| [social-preview.png](social-preview.png) | 1280 × 640 | Ready-to-upload social preview, approximately 330 KiB |

The social SVG contains an embedded raster sculpture and outlined vector typography. The logo and wordmarks are vector artwork. All production files are static, have accessible SVG titles, and require no external images, fonts, scripts or network requests. Existing asset filenames remain valid.

## Palette and typography

| Role | Color |
| --- | --- |
| Shield coral | `#F04B57` |
| Ink | `#17191D` |
| Paper | `#F7F7F5` |
| Supporting text | `#64666B` |

The wordmark uses Avenir Next Bold with optical spacing. Supporting copy uses Helvetica Neue. The production SVGs contain letter outlines so typography remains consistent without either font installed. Live text is retained in the editable source compositions.

## Usage

- Use the flat symbol for documentation, navigation and small interfaces. Use the dimensional artwork for the social card or other large editorial placements.
- Keep at least one quarter of the visible symbol width clear around the standalone mark. The primary square asset already includes this margin.
- Preserve proportions and the diagonal opening. Do not add an outer shield, ring, glow, extra badges or animation.
- The coral mark works on both paper and ink backgrounds. Choose the matching compact wordmark variant for the background.
- Prefer a symbol of at least 24 px for interfaces; the favicon was visually checked at 16, 24, 32 and 64 px on both light and dark backgrounds.
- Keep the social card at its 2:1 ratio. For other aspect ratios, recompose from the source instead of stretching or cropping the title.

For GitHub, upload `social-preview.png` through the repository's **Settings → Social preview** control. Merely committing the file does not update that setting. The export follows GitHub's [1280 × 640 recommendation and under-1-MB limit](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/customizing-your-repositorys-social-media-preview).

## Editable sources and provenance

- [source/logo-concept.png](source/logo-concept.png): original generated direction, reconstructed and refined into the two clean paths in `logo.svg`.
- [source/logo-hero.png](source/logo-hero.png): transparent material rendering used in the social composition.
- [source/logo-compact.svg](source/logo-compact.svg): wordmark composition with live text.
- [source/social-preview.svg](source/social-preview.svg): social composition with live text and a relative image link to `logo-hero.png`. Keep these source files together when opening in a vector editor.
- [source/PROMPTS.md](source/PROMPTS.md): the exact prompts and reference used with the built-in image generator.

The built-in image generator produced the concept and dimensional artwork. The final mark was rebuilt as clean SVG paths, the typography was composed and outlined, and PNG files were exported from their corresponding production SVGs with Bun-based tooling. No project dependency was added for asset generation.

This is an independent NestShield identity; it does not use Apple marks or imply an Apple affiliation. See the repository [LICENSE](../LICENSE) for the project's license.

Updated October 21, 2026.
