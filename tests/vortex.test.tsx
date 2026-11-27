import { expect, test } from 'claude-code/testing'

const BACKDROP = {
  plugin: 'quiet-vortex',
  component: 'Backdrop',
  props: { scene: 'vortex', plugin: 'quiet-vortex', glass: false },
} as const

test('the session starts with the vortex look', async ($, on) => {
  const sets: { backdrop?: { scene?: string }; colors?: unknown }[] = []
  on('theme.set', (_, e) => {
    sets.push(e)

    return { value: { isDrawn: true, requestId: 'look' } }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  expect(sets.length).toBe(1)
  expect(sets[0]?.backdrop?.scene).toBe('vortex')
  expect(sets[0]?.colors).toBeDefined()
})

test('the backdrop is the shader over the still frame, on desktop and mobile', async $ => {
  for (const surface of ['desktop', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...BACKDROP, surface })
    const shader = await ui.find({ type: 'Shader' })
    const values = shader?.props.values as Record<string, number> | undefined

    expect(shader?.props.module).toBe('hooks/vortex.ts')
    expect(values?.speed).toBe(1)
    expect(values?.size).toBe(1.15)
    expect(values?.intensity).toBe(0.8)
    expect(values?.label).toBeGreaterThan(60)

    const svg = await ui.find({ type: 'Svg' })
    const source = String(svg?.props.source)

    expect(source).toContain('QUIET ENGINES')
    expect(source).toContain('prefers-color-scheme: light')
    expect(source.length).toBeLessThan(131072)
    await ui.unmount()
  }
})

test('an empty wordmark leaves the eye empty', { options: { label: '', size: 2 } }, async $ => {
  const ui = await $.ui.mount({ ...BACKDROP, surface: 'desktop' })
  const values = (await ui.find({ type: 'Shader' }))?.props.values as Record<string, number> | undefined

  expect(values?.label).toBe(0)
  expect(values?.size).toBe(2)
  expect(String((await ui.find({ type: 'Svg' }))?.props.source)).not.toContain('class="word"')
  await ui.unmount()
})

test("another plugin's backdrop is left alone", async $ => {
  const ui = await $.ui.mount({
    ...BACKDROP,
    surface: 'desktop',
    props: { scene: 'vortex', plugin: 'someone-else', glass: false },
  })

  expect(await ui.find({ type: 'Shader' })).toBeUndefined()
  await ui.unmount()
})
