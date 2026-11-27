# quiet-vortex

The Quiet Engines vortex behind the Claude Code desktop conversation: a tilted disc of ASCII that winds slowly into a calm eye. It has a dark mode and a light mode, and switches between them with the app.

<picture>
  <source media="(prefers-color-scheme: light)" srcset="media/vortex-light.avif">
  <img src="media/vortex-dark.avif" alt="An ASCII vortex winding slowly into a calm eye that holds the words QUIET ENGINES, while a bright flare spirals down one arm">
</picture>

The backdrop alone, rendered from the mod's own shader in a 1512 × 945 window. In the app, the conversation sits on top of it.

## Install

At the prompt of a terminal session:

```
/plugin install quiet-vortex --marketplace QuietEngines/quiet-vortex
```

Answer `y` to add the marketplace, then pick a scope. From a shell:

```bash
claude plugin install quiet-vortex --marketplace QuietEngines/quiet-vortex
```

In the desktop app, where `/plugin` does not run: click + next to the prompt box, then Plugins, Add marketplace with `QuietEngines/quiet-vortex`, then Add plugin.

The vortex draws in the Claude Code desktop and mobile apps. The terminal and editors draw no backdrop.

## Light and dark

The vortex follows the app's appearance setting. Dark mode is void with copper and a cream glow. Light mode is ink on bone, with the copper deepened so it stays legible. The app's own surfaces, text and accent switch with it.

Dark on the left, light on the right. The loop at the top follows your GitHub theme.

<p>
  <img src="media/vortex-dark.avif" width="49%" alt="Dark mode: copper and cream glyphs on near-black">
  <img src="media/vortex-light.avif" width="49%" alt="Light mode: rust and ink glyphs on warm off-white">
</p>

## What it does

- **The eye.** A copper ring with two loose arms, a stone field of streaks around it, and an almond pupil that holds the wordmark.
- **Motion.** The arms turn slowly. Inner rings turn faster than outer ones, and everything falls gently inward.
- **Flares.** About every 11 seconds, a bright flare spirals down an arm into the eye.
- **Pointer.** Moving the cursor heats the ring under it and bends the streaks around it.
- **Reduce Motion.** With Reduce Motion on, on mobile, or where shaders don't play, a still frame of the same vortex shows instead, in light or dark to match.

## Options

Set from the config menu (`quiet-vortex` rows):

| Option | Default | What it does |
| --- | --- | --- |
| Size | 1.15 | Ring radius. Above 1.3 the ring frames the window and the conversation sits in the eye. |
| Intensity | 0.8 | How strongly the glyphs and glow show. |
| Speed | 1 | Rotation, infall and flares together. |
| Wordmark | Quiet Engines | The text in the eye. Leave it empty for none. |

## How it draws

- `hooks/register.tsx` sets the look (light and dark surfaces, copper accent) and answers the `Backdrop` with a `Shader` over an `Svg`.
- `hooks/vortex.ts` is the live scene. A one-texel buffer keeps the pointer's heat, a quarter-resolution buffer holds the field for each character cell, and the picture draws each cell's glyph as a shape from the ramp ` .:-=+*#%@`.
- `hooks/still.ts` builds the still frame from the same maths on the CPU. It shows wherever the shader doesn't play, holds the wordmark, and tells the shader which mode the app is in.

## License

MIT. See [LICENSE](LICENSE). The simplex noise in `hooks/vortex.ts` follows webgl-noise by Ashima Arts and Stefan Gustavson, also under the MIT License.
