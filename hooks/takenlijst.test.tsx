import { expect, mock, test } from 'claude-code/testing'

const PANE = {
  plugin: 'takenlijst',
  component: 'Pane',
  requestId: 'takenlijst',
  props: {
    title: 'Takenlijst',
    isFocused: true,
    bodyColumns: 60,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 40 },
    view: {},
  },
} as const

function engine(on: any) {
  mock.store(on)
  on('command.register', () => ({ value: { command: 'takenlijst' } }))
  on('tool.register', (_: unknown, e: any) => ({ value: { tool: `mcp__takenlijst__${e.name}` } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_: unknown, e: any) => ({ cwd: e.cwd }))
}

test('het paneel toont fases, voortgang en een taak klapt open', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect(await ui.find({ key: 'fase:voorbereiding' })).toBeDefined()
    expect(await ui.find({ key: 'open:B4' })).toBeDefined()
    await ui.unmount()
  }

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'open:B3' })
  expect(await ui.find({ key: 'sub:B3.1' })).toBeDefined()
  await ui.press({ key: 'sub:B3.1' })
  expect((await ui.find({ key: 'sub:B3.1' }) as any)?.props?.label ?? '').toContain('☑')
  await ui.input({ key: 'zoek', text: 'betaalprovider' })
  expect(await ui.find({ key: 'open:B4' })).toBeDefined()
  expect(await ui.find({ key: 'open:V1' })).toBeUndefined()
  await ui.unmount()
})

test('Claude voegt een taak toe en vinkt die af', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const added = await $.tool.call({
    tool: 'mcp__takenlijst__taak_toevoegen',
    fase: 'testen',
    titel: 'Securityscan',
    subtaken: ['Dependency-audit', 'Pentest'],
  } as any)
  expect(JSON.stringify(added)).toContain('T5')
  const upd = await $.tool.call({
    tool: 'mcp__takenlijst__taak_bijwerken',
    id: 'T5',
    subtaken_afvinken: ['1'],
    status: 'done',
  } as any)
  expect(JSON.stringify(upd)).toContain('Klaar')
  const read = await $.tool.call({ tool: 'mcp__takenlijst__taken_lezen', id: 'T5' } as any)
  const task = JSON.parse((read as any).result)
  expect(task.status).toBe('done')
  expect(task.subtasks[0].done).toBe(true)
  expect(task.link.toolUseId).toBeDefined()
})
