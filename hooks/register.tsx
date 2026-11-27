import type { Register, ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'
import { stillScene, wordmarkHalfWidth } from './still.js'

const PLUGIN = 'quiet-vortex'
const SCENE = 'vortex'

/* The app's own surfaces in the vortex's two registers: void by night, bone by
   day, copper as the one accent and the alert red as danger. */
const { theme, problems } = makeColors({
  label: 'Quiet Engines',
  roles: { accent: '#c67d4a', danger: '#e63b2e', success: '#7d9a5a', warning: '#d19a3a', pro: '#9a7fb8' },
  light: {
    gray: {
      anchors: {
        'surface-0': '#efebe4',
        'surface-1': '#f5f2ec',
        'surface-2': '#faf8f4',
        'text-primary': '#1c1a17',
        'text-secondary': '#4a463f',
        'text-muted': '#69645c',
      },
    },
  },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0b0a09',
        'surface-1': '#131210',
        'surface-2': '#1a1816',
        'surface-3': '#211f1c',
        'text-primary': '#e8e5df',
        'text-secondary': '#bcb7af',
        'text-muted': '#8f8a83',
      },
    },
  },
})

const LOOK: ThemeSetArgs = { colors: theme, backdrop: { scene: SCENE } }

const numberOption = (value: unknown, fallback: number, low: number, high: number) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : fallback

export const register: Register = (on, options) => {
  const size = numberOption(options.size, 1.15, 0.5, 2)
  const intensity = numberOption(options.intensity, 0.8, 0.2, 1)
  const speed = numberOption(options.speed, 1, 0.25, 2)
  const label = typeof options.label === 'string' ? options.label : 'Quiet Engines'

  /* worked out once per load: the options only change by reloading the module */
  const still = stillScene(size, label)
  const values = { speed, size, intensity, label: wordmarkHalfWidth(label) }

  on('session.start', async ($, e, next) => {
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))

    if (unpainted !== undefined) {
      $.ui.log(unpainted)
    }
    try {
      await $.theme.set(LOOK)
    } catch (error) {
      $.ui.log(String(error))
    }

    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') {
      return next(e)
    }
    if (e.props.plugin !== PLUGIN || e.props.scene !== SCENE) {
      return next(e)
    }

    const { Shader, Svg } = $.ui.resolve(e)

    return (
      <Shader module="./vortex.ts" values={values}>
        <Svg source={still} alt="An ASCII vortex turning slowly around a calm eye" />
      </Shader>
    )
  })
}
