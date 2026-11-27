# quiet-vortex

The Quiet Engines vortex behind the Claude Code desktop conversation: a tilted disc of ASCII that winds slowly into a calm eye, in void by night and bone by day.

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

## What it does

- **The eye.** A copper ring with two loose arms, a stone field of streaks around it, and an almond pupil that holds the wordmark.
- **Motion.** The arms turn slowly. Inner rings turn faster than outer ones, and everything falls gently inward.
- **Flares.** About every 11 seconds, a bright flare spirals down an arm into the eye.
- **Pointer.** Moving the cursor heats the ring under it and bends the streaks around it.
- **Light and dark.** It follows the app. Dark is void with copper and a cream glow. Light is ink on bone, with the copper deepened to stay legible. The app's own surfaces, text and accent change with it.
- **Reduce Motion.** With Reduce Motion on, on mobile, or where shaders don't play, a still frame of the same vortex shows instead.

## Options

Set from the config menu (`quiet-vortex` rows):

| Option | Default | What it does |
| --- | --- | --- |
| Size | 1.15 | Ring radius. Above 1.3 the ring frames the window and the conversation sits in the eye. |
| Intensity | 0.8 | How strongly the glyphs and glow show. |
| Speed | 1 | Rotation, infall and flares together. |
| Wordmark | Quiet Engines | The text in the eye. Leave it empty for none. |

## How it draws

- `hooks/register.tsx` sets the look (void and bone surfaces, copper accent) and answers the `Backdrop` with a `Shader` over an `Svg`.
- `hooks/vortex.ts` is the live scene. A one-texel buffer keeps the pointer's heat, a quarter-resolution buffer holds the field for each character cell, and the picture draws each cell's glyph as a shape from the ramp ` .:-=+*#%@`.
- `hooks/still.ts` builds the still frame from the same maths on the CPU. It shows wherever the shader doesn't play, holds the wordmark, and tells the shader which mode the app is in.
