import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Filter, Note, Project, Status, Task, View } from '../types'
import { seedProject } from './seed'

const PANE = 'takenlijst'
const TITLE = 'Takenlijst'
const STORE_KEY = 'project-v1'

const projectAtom = atom({ plugin: 'takenlijst', key: 'project' } as const, null, {
  shape: 'project-1',
})
const DEFAULT_VIEW: View = {
  query: '',
  filter: 'all',
  open: [],
  closedPhases: [],
  newPhase: '',
}
const viewAtom = atom({ plugin: 'takenlijst', key: 'view' } as const, DEFAULT_VIEW, {
  shape: 'view-1',
})

const STATUS_LABEL: Record<Status, string> = {
  todo: 'Te doen',
  doing: 'Bezig',
  blocked: 'Geblokkeerd',
  done: 'Klaar',
}
const STATUS_ICON: Record<Status, string> = {
  todo: '○',
  doing: '◐',
  blocked: '⊘',
  done: '●',
}
const STATUS_COLOR: Record<Status, string> = {
  todo: 'subtle',
  doing: 'warning',
  blocked: 'error',
  done: 'success',
}
const STATUSES: Status[] = ['todo', 'doing', 'blocked', 'done']

type $T = EngineInterface

// ── Opslag ──────────────────────────────────────────────────────────

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T
}

async function loadProject($: $T): Promise<Project> {
  const held = await read($, projectAtom)
  if (held) return held
  const stored = (await $.store.get(STORE_KEY)) as Project | undefined
  const project = stored && Array.isArray(stored.tasks) ? stored : seedProject()
  await update($, projectAtom, () => project)
  if (!stored) await $.store.set(STORE_KEY, project)
  return project
}

async function mutate($: $T, fn: (p: Project) => void): Promise<Project> {
  const draft = clone(await loadProject($))
  fn(draft)
  await update($, projectAtom, () => draft)
  await $.store.set(STORE_KEY, draft)
  return draft
}

async function setView($: $T, fn: (v: View) => View): Promise<void> {
  await update($, viewAtom, v => fn(v ?? DEFAULT_VIEW))
}

// ── Hulpjes ─────────────────────────────────────────────────────────

function now(): string {
  return new Date().toISOString()
}

function bar(frac: number, width = 14): string {
  const full = Math.round(frac * width)
  return '█'.repeat(full) + '░'.repeat(width - full)
}

function pct(done: number, total: number): string {
  return total === 0 ? '—' : `${Math.round((done / total) * 100)}%`
}

function findPhase(p: Project, q: string) {
  const l = q.trim().toLowerCase()
  return (
    p.phases.find(f => f.id.toLowerCase() === l) ??
    p.phases.find(f => f.title.toLowerCase() === l) ??
    p.phases.find(f => f.title.toLowerCase().includes(l))
  )
}

function slug(s: string): string {
  return (
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'fase'
  )
}

function ensurePhase(p: Project, q: string) {
  const found = findPhase(p, q)
  if (found) return found
  let id = slug(q)
  while (p.phases.some(f => f.id === id)) id += '-2'
  const phase = { id, title: q.trim() }
  p.phases.push(phase)
  return phase
}

function newTaskId(p: Project, phaseId: string): string {
  const prefix = (phaseId.replace(/[^a-z]/gi, '')[0] ?? 'T').toUpperCase()
  let n = 1
  while (p.tasks.some(t => t.id === `${prefix}${n}`)) n++
  return `${prefix}${n}`
}

function findSub(task: Task, ref: string) {
  const l = ref.trim().toLowerCase()
  return (
    task.subtasks.find(s => s.id.toLowerCase() === l) ??
    task.subtasks[Number(l) - 1] ??
    task.subtasks.find(s => s.title.toLowerCase().includes(l))
  )
}

function matchWhere(t: Task, q: string): string[] {
  if (!q) return []
  const l = q.toLowerCase()
  const has = (s: string) => s.toLowerCase().includes(l)
  const where: string[] = []
  if (has(t.title) || has(t.id)) where.push('titel')
  if (has(t.details)) where.push('details')
  if (t.subtasks.some(s => has(s.title))) where.push('subtaak')
  if (t.criteria.some(has)) where.push('criteria')
  if (t.notes.some(n => has(n.text))) where.push('notitie')
  return where
}

function taskLine(t: Task): string {
  const subs = t.subtasks.filter(s => s.done).length
  return `${t.id} [${STATUS_LABEL[t.status]}] ${t.title} (subtaken ${subs}/${t.subtasks.length})`
}

function taskFull(t: Task): string {
  return JSON.stringify(t, null, 2)
}

/** Het laatste bericht van de gebruiker: waar deze taak besproken werd. */
async function lastUserMessage($: $T): Promise<{ id?: string; quote?: string }> {
  try {
    const rows = await $.session.messages({ last: 80 })
    if ('deny' in rows) return {}
    for (let i = rows.length - 1; i >= 0; i--) {
      const r = rows[i]
      if (!r) continue
      if (r.role === 'user' && r.text.trim() && !(r.toolResults?.length) && r.uuid) {
        const flat = r.text.replace(/\s+/g, ' ').trim()
        return { id: r.uuid, quote: flat.length > 90 ? `${flat.slice(0, 90)}…` : flat }
      }
    }
  } catch {
    // geen transcript beschikbaar: dan geen link
  }
  return {}
}

function strArr(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
}

function isStatus(v: unknown): v is Status {
  return typeof v === 'string' && (STATUSES as string[]).includes(v)
}

// ── Tools voor Claude ───────────────────────────────────────────────

const STATUS_SCHEMA = {
  type: 'string',
  enum: STATUSES,
  description: 'todo = te doen, doing = bezig, blocked = geblokkeerd, done = klaar',
}

const TOOLS = [
  {
    name: 'taken_lezen',
    description:
      'Lees de takenlijst uit het zijpaneel naast het gesprek. Houd die lijst tijdens het werk bij: zet een taak op doing als je begint, vink subtaken af zodra ze af zijn, leg beslissingen vast als notitie en zet de taak op done als de acceptatiecriteria gehaald zijn. Zonder argumenten: overzicht per fase. Met id: alle details van één taak. Met zoek/status: gefilterd overzicht.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Taak-id, bijv. "B3"' },
        zoek: { type: 'string', description: 'Zoekt in titels, details, subtaken, criteria en notities' },
        status: STATUS_SCHEMA,
      },
    },
    isReadOnly: true as const,
  },
  {
    name: 'taak_toevoegen',
    description:
      'Voeg een taak toe aan de takenlijst. De taak wordt automatisch gekoppeld aan het laatste bericht van de gebruiker, zodat die er vanuit het paneel naartoe kan springen. Een onbekende fase wordt aangemaakt.',
    inputSchema: {
      type: 'object',
      properties: {
        fase: { type: 'string', description: 'Fase-id of (deel van de) fasetitel' },
        titel: { type: 'string' },
        details: { type: 'string', description: 'Wat er moet gebeuren' },
        status: STATUS_SCHEMA,
        subtaken: { type: 'array', items: { type: 'string' } },
        criteria: { type: 'array', items: { type: 'string' }, description: 'Acceptatiecriteria' },
        afhankelijk_van: { type: 'array', items: { type: 'string' }, description: 'Taak-ids' },
        notities: { type: 'array', items: { type: 'string' } },
      },
      required: ['fase', 'titel'],
    },
  },
  {
    name: 'taak_bijwerken',
    description:
      'Werk een taak bij: status (ook afvinken met status "done"), tekst, subtaken toevoegen/afvinken, criteria, afhankelijkheden of een notitie. Velden die je weglaat blijven ongewijzigd.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        status: STATUS_SCHEMA,
        titel: { type: 'string' },
        details: { type: 'string' },
        fase: { type: 'string' },
        subtaken_toevoegen: { type: 'array', items: { type: 'string' } },
        subtaken_afvinken: {
          type: 'array',
          items: { type: 'string' },
          description: 'Subtaak-ids (bijv. "B3.2"), volgnummers ("2") of deel van de titel',
        },
        subtaken_openzetten: { type: 'array', items: { type: 'string' } },
        criteria: { type: 'array', items: { type: 'string' }, description: 'Vervangt alle criteria' },
        criteria_toevoegen: { type: 'array', items: { type: 'string' } },
        afhankelijk_van: { type: 'array', items: { type: 'string' }, description: 'Vervangt alle afhankelijkheden' },
        notitie: { type: 'string', description: 'Voegt een notitie toe' },
        koppel_aan_bericht: {
          type: 'boolean',
          description: 'Koppel de taak (opnieuw) aan het laatste bericht van de gebruiker. Standaard alleen als er nog geen koppeling is.',
        },
      },
      required: ['id'],
    },
  },
  {
    name: 'taak_verwijderen',
    description: 'Verwijder een taak uit de takenlijst (alleen als de gebruiker daarom vraagt).',
    inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
    isDestructive: true as const,
  },
  {
    name: 'project_instellen',
    description:
      'Hernoem het project, stel de fases in, of begin opnieuw met een lege lijst (wis_taken) — bijvoorbeeld om het voorbeeldproject te vervangen door een echt project.',
    inputSchema: {
      type: 'object',
      properties: {
        naam: { type: 'string' },
        fases: { type: 'array', items: { type: 'string' }, description: 'Fasetitels in volgorde' },
        wis_taken: { type: 'boolean' },
      },
    },
  },
]

// ── Registratie ─────────────────────────────────────────────────────

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'takenlijst',
      description: 'Open de takenlijst (of: /takenlijst voorbeeld — herstel het voorbeeldproject)',
    })
    for (const spec of TOOLS) {
      await $.tool.register({ ...spec, isDeferred: false })
    }
    await loadProject($)
    void $.ui.open({ id: PANE, title: TITLE })

    return next(e)
  })

  on('command.run', { command: 'takenlijst' }, async ($, e) => {
    if (e.args.trim() === 'voorbeeld') {
      const p = seedProject()
      await update($, projectAtom, () => p)
      await $.store.set(STORE_KEY, p)
      await setView($, () => DEFAULT_VIEW)
      await $.ui.open({ id: PANE, title: TITLE })
      return { text: 'Voorbeeldproject hersteld.' }
    }
    await $.ui.open({ id: PANE, title: TITLE })
    return { text: 'Takenlijst geopend.' }
  })

  on('tool.run', { tool: 'mcp__takenlijst__taken_lezen' }, async ($, e) => {
    const input = e as unknown as Record<string, unknown>
    const p = await loadProject($)
    const id = typeof input.id === 'string' ? input.id : ''
    if (id) {
      const t = p.tasks.find(x => x.id.toLowerCase() === id.toLowerCase())
      return { result: t ? taskFull(t) : `Geen taak met id ${id}.` }
    }
    const zoek = typeof input.zoek === 'string' ? input.zoek : ''
    const status = isStatus(input.status) ? input.status : undefined
    const lines = [`Project: ${p.name}`]
    for (const f of p.phases) {
      const all = p.tasks.filter(t => t.phase === f.id)
      const shown = all.filter(t => (!status || t.status === status) && (!zoek || matchWhere(t, zoek).length))
      if (!shown.length && (zoek || status)) continue
      const done = all.filter(t => t.status === 'done').length
      lines.push(`\n## ${f.title} (id: ${f.id}) — ${done}/${all.length} klaar`)
      for (const t of shown) lines.push(`- ${taskLine(t)}`)
    }
    return { result: lines.join('\n') }
  })

  on('tool.run', { tool: 'mcp__takenlijst__taak_toevoegen' }, async ($, e) => {
    const input = e as unknown as Record<string, unknown>
    const link = await lastUserMessage($)
    let created: Task | undefined
    await mutate($, p => {
      const phase = ensurePhase(p, String(input.fase ?? 'Overig'))
      const id = newTaskId(p, phase.id)
      created = {
        id,
        phase: phase.id,
        title: String(input.titel ?? 'Nieuwe taak'),
        status: isStatus(input.status) ? input.status : 'todo',
        details: typeof input.details === 'string' ? input.details : '',
        subtasks: strArr(input.subtaken).map((title, i) => ({ id: `${id}.${i + 1}`, title, done: false })),
        criteria: strArr(input.criteria),
        dependsOn: strArr(input.afhankelijk_van),
        notes: strArr(input.notities).map((text): Note => ({ text, by: 'Claude', at: now() })),
        link: { messageId: link.id, toolUseId: e.tool_use_id, quote: link.quote },
      }
      p.tasks.push(created)
    })
    await setView($, v => ({ ...v, open: [...v.open, created!.id] }))
    return { result: `Taak ${created!.id} toegevoegd: ${created!.title}` }
  })

  on('tool.run', { tool: 'mcp__takenlijst__taak_bijwerken' }, async ($, e) => {
    const input = e as unknown as Record<string, unknown>
    const id = String(input.id ?? '')
    const current = (await loadProject($)).tasks.find(t => t.id.toLowerCase() === id.toLowerCase())
    if (!current) return { result: `Geen taak met id ${id}. Gebruik taken_lezen voor de ids.` }
    const wantLink = input.koppel_aan_bericht === true || (!current.link?.messageId && input.koppel_aan_bericht !== false)
    const link = wantLink ? await lastUserMessage($) : {}
    const changes: string[] = []
    await mutate($, p => {
      const t = p.tasks.find(x => x.id === current.id)!
      if (isStatus(input.status)) {
        t.status = input.status
        changes.push(`status → ${STATUS_LABEL[t.status]}`)
      }
      if (typeof input.titel === 'string') t.title = input.titel
      if (typeof input.details === 'string') t.details = input.details
      if (typeof input.fase === 'string') t.phase = ensurePhase(p, input.fase).id
      for (const title of strArr(input.subtaken_toevoegen)) {
        let n = t.subtasks.length + 1
        while (t.subtasks.some(s => s.id === `${t.id}.${n}`)) n++
        t.subtasks.push({ id: `${t.id}.${n}`, title, done: false })
        changes.push(`subtaak + ${title}`)
      }
      for (const ref of strArr(input.subtaken_afvinken)) {
        const s = findSub(t, ref)
        if (s) {
          s.done = true
          changes.push(`✓ ${s.title}`)
        }
      }
      for (const ref of strArr(input.subtaken_openzetten)) {
        const s = findSub(t, ref)
        if (s) s.done = false
      }
      if (Array.isArray(input.criteria)) t.criteria = strArr(input.criteria)
      t.criteria.push(...strArr(input.criteria_toevoegen))
      if (Array.isArray(input.afhankelijk_van)) t.dependsOn = strArr(input.afhankelijk_van)
      if (typeof input.notitie === 'string' && input.notitie.trim()) {
        t.notes.push({ text: input.notitie.trim(), by: 'Claude', at: now() })
      }
      if (t.status === 'todo' && t.subtasks.some(s => s.done) && !isStatus(input.status)) t.status = 'doing'
      if (link.id) t.link = { messageId: link.id, toolUseId: e.tool_use_id, quote: link.quote }
      else if (!t.link) t.link = { toolUseId: e.tool_use_id }
    })
    return { result: `Taak ${current.id} bijgewerkt${changes.length ? `: ${changes.join(', ')}` : ''}.` }
  })

  on('tool.run', { tool: 'mcp__takenlijst__taak_verwijderen' }, async ($, e) => {
    const input = e as unknown as Record<string, unknown>
    const id = String(input.id ?? '')
    let found = false
    await mutate($, p => {
      found = p.tasks.some(t => t.id === id)
      p.tasks = p.tasks.filter(t => t.id !== id)
    })
    return { result: found ? `Taak ${id} verwijderd.` : `Geen taak met id ${id}.` }
  })

  on('tool.run', { tool: 'mcp__takenlijst__project_instellen' }, async ($, e) => {
    const input = e as unknown as Record<string, unknown>
    await mutate($, p => {
      if (typeof input.naam === 'string') p.name = input.naam
      if (input.wis_taken === true) p.tasks = []
      const fases = strArr(input.fases)
      if (fases.length) {
        const kept = fases.map(title => findPhase(p, title) ?? { id: '', title })
        const phases: Project['phases'] = []
        for (const f of kept) {
          let id = f.id || slug(f.title)
          while (phases.some(x => x.id === id)) id += '-2'
          phases.push({ id, title: f.title })
        }
        // taken in fases die verdwijnen gaan naar de eerste fase
        for (const t of p.tasks) if (!phases.some(f => f.id === t.phase)) t.phase = phases[0]?.id ?? t.phase
        p.phases = phases
      }
    })
    return { result: 'Project bijgewerkt.' }
  })

  // ── Het paneel ──────────────────────────────────────────────────

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const els = $.ui.resolve(e)
    const { Box, Text, Button, Input, Select } = els
    const Svg = 'Svg' in els ? els.Svg : undefined
    const p = await loadProject($)
    const view = (await read($, viewAtom)) ?? DEFAULT_VIEW
    const q = view.query.trim()
    const isTerm = e.surface === 'terminal'

    const total = p.tasks.length
    const done = p.tasks.filter(t => t.status === 'done').length
    const count = (s: Filter) => (s === 'all' ? total : p.tasks.filter(t => t.status === s).length)

    // Voortgangsbalk: een dunne afgeronde SVG-balk, tekstbalk op de terminal.
    const progress = (frac: number, key: string, width = 160) => {
      if (isTerm || !Svg) return <Text color={frac >= 1 ? 'success' : 'suggestion'}>{bar(frac, 16)}</Text>
      const w = Math.max(0, Math.min(1, frac)) * width
      const fill = frac >= 1 ? '#3fa66b' : '#4a8bd6'
      const src =
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="6" viewBox="0 0 ${width} 6">` +
        `<rect x="0" y="0" width="${width}" height="6" rx="3" fill="#8a8a8a" fill-opacity="0.22"/>` +
        (w > 0 ? `<rect x="0" y="0" width="${Math.max(6, w).toFixed(1)}" height="6" rx="3" fill="${fill}"/>` : '') +
        `</svg>`
      return <Svg key={`bar:${key}`} source={src} alt={`${Math.round(frac * 100)}% klaar`} />
    }

    if (e.props.placement === 'widget') {
      return (
        <Box flexDirection="column" gap="xs">
          <Text weight="semibold" wrap="truncate-end">{p.name}</Text>
          {progress(total ? done / total : 0, 'widget', 120)}
          <Text size="caption" color="subtle">
            {done}/{total} klaar · {count('doing')} bezig
            {count('blocked') ? ` · ${count('blocked')} geblokkeerd` : ''}
          </Text>
        </Box>
      )
    }

    const byId = new Map(p.tasks.map(t => [t.id, t]))
    const isOpen = (id: string) => view.open.includes(id)
    const toggleOpen = (id: string) =>
      setView($, v => ({ ...v, open: v.open.includes(id) ? v.open.filter(x => x !== id) : [...v.open, id] }))

    const setStatus = (id: string, s: Status) =>
      mutate($, pr => {
        const t = pr.tasks.find(x => x.id === id)
        if (t) t.status = s
      })

    const jumpToTask = async (id: string) => {
      const t = byId.get(id)
      if (!t) return
      await setView($, v => ({
        ...v,
        query: '',
        filter: 'all',
        open: v.open.includes(id) ? v.open : [...v.open, id],
        closedPhases: v.closedPhases.filter(x => x !== t.phase),
      }))
      await $.ui.scroll({ in: PANE, to: { key: `open:${id}` }, block: 'start' })
    }

    const jumpToChat = async (t: Task) => {
      const targets = [t.link?.messageId, t.link?.toolUseId].filter((x): x is string => !!x)
      let reason = 'Geen gekoppeld bericht.'
      for (const requestId of targets) {
        const r = await $.ui.scroll({ to: { requestId }, block: 'start' })
        if (!('deny' in r) || !r.deny) return
        reason = r.deny
      }
      $.ui.toast(`Kan niet naar het bericht springen: ${reason}`)
    }

    const visible = (t: Task) =>
      (view.filter === 'all' || t.status === view.filter) && (!q || matchWhere(t, q).length > 0)

    const section = (label: string, extra?: string) => (
      <Box flexDirection="row" gap="xs" marginTop="xs">
        <Text size="caption" weight="semibold" color="subtle">{label.toUpperCase()}</Text>
        {extra ? <Text size="caption" color="subtle">{extra}</Text> : null}
      </Box>
    )

    const renderTask = (t: Task) => {
      const subDone = t.subtasks.filter(s => s.done).length
      const open = isOpen(t.id)
      const where = matchWhere(t, q)
      const waiting = t.dependsOn.filter(d => byId.get(d)?.status !== 'done')
      const isDone = t.status === 'done'
      return (
        <Box flexDirection="column">
          <Box key={`row:${t.id}`} flexDirection="row" alignItems="center" gap="xs" paddingX="xs" hover={{ backgroundColor: '#8882' }}>
            <Button
              key={`klaar:${t.id}`}
              plain
              dimColor={!isDone}
              label={isDone ? '☑' : '☐'}
              onPress={() => setStatus(t.id, isDone ? (subDone ? 'doing' : 'todo') : 'done')}
            />
            <Box flexGrow={1} flexShrink={1}>
              <Button key={`open:${t.id}`} plain label={`${t.id} ${t.title}`} onPress={() => toggleOpen(t.id)}>
                <Box flexDirection="row" gap="xs">
                  <Text color={STATUS_COLOR[t.status]}>{STATUS_ICON[t.status]}</Text>
                  <Box flexGrow={1} flexShrink={1}>
                    <Text wrap="truncate-end" color={isDone ? 'subtle' : undefined} strikethrough={isDone}>
                      {t.title}
                    </Text>
                  </Box>
                  <Text size="caption" color="subtle" tabular>
                    {t.subtasks.length ? `${subDone}/${t.subtasks.length}` : ''}
                  </Text>
                </Box>
              </Button>
            </Box>
          </Box>
          {where.length > 0 && (
            <Box paddingLeft="lg">
              <Text size="caption" color="subtle">gevonden in {where.join(', ')}</Text>
            </Box>
          )}
          {open && (
            <Box
              flexDirection="column"
              gap="xs"
              marginLeft="md"
              marginY="xs"
              paddingX="sm"
              paddingY="xs"
              borderStyle="round"
              borderColor="#8885"
            >
              <Box flexDirection="row" alignItems="center" gap="sm" justifyContent="space-between">
                <Text size="caption" color="subtle">{t.id}</Text>
                <Select
                  key={`status:${t.id}`}
                  value={t.status}
                  options={STATUSES.map(s => ({ value: s, label: `${STATUS_ICON[s]} ${STATUS_LABEL[s]}` }))}
                  onSelect={(v: string) => isStatus(v) && setStatus(t.id, v)}
                />
              </Box>

              <Text>{t.details || 'Nog geen omschrijving.'}</Text>

              {section('Subtaken', t.subtasks.length ? `${subDone} van ${t.subtasks.length}` : undefined)}
              {t.subtasks.map(s => (
                <Button
                  key={`sub:${s.id}`}
                  plain
                  dimColor={s.done}
                  label={`${s.done ? '☑' : '☐'}  ${s.title}`}
                  onPress={() =>
                    mutate($, pr => {
                      const tt = pr.tasks.find(x => x.id === t.id)
                      const ss = tt?.subtasks.find(x => x.id === s.id)
                      if (!tt || !ss) return
                      ss.done = !ss.done
                      if (tt.status === 'todo' && ss.done) tt.status = 'doing'
                    })
                  }
                />
              ))}
              <Input
                key={`subnew:${t.id}`}
                placeholder="Subtaak toevoegen…"
                submitLabel="toevoegen"
                onSubmit={(v: string) =>
                  v.trim() &&
                  mutate($, pr => {
                    const tt = pr.tasks.find(x => x.id === t.id)
                    if (!tt) return
                    let n = tt.subtasks.length + 1
                    while (tt.subtasks.some(s => s.id === `${tt.id}.${n}`)) n++
                    tt.subtasks.push({ id: `${tt.id}.${n}`, title: v.trim(), done: false })
                  })
                }
              />

              {section('Acceptatiecriteria')}
              {t.criteria.length === 0 && <Text color="subtle">Nog geen criteria.</Text>}
              {t.criteria.map(c => (
                <Box flexDirection="row" gap="xs">
                  <Text color="subtle">•</Text>
                  <Box flexShrink={1}>
                    <Text>{c}</Text>
                  </Box>
                </Box>
              ))}

              {section('Afhankelijk van')}
              {t.dependsOn.length === 0 && <Text color="subtle">Geen.</Text>}
              {t.dependsOn.map(d => {
                const dt = byId.get(d)
                return (
                  <Button
                    key={`dep:${t.id}:${d}`}
                    plain
                    label={dt ? `${STATUS_ICON[dt.status]}  ${d} · ${dt.title}` : `?  ${d} (onbekend)`}
                    onPress={() => jumpToTask(d)}
                  />
                )
              })}
              {waiting.length > 0 && !isDone && (
                <Text size="caption" color="warning">Wacht nog op {waiting.join(', ')}</Text>
              )}

              {section('Notities')}
              {t.notes.length === 0 && <Text color="subtle">Nog geen notities.</Text>}
              {t.notes.map(nt => (
                <Box flexDirection="column">
                  <Text>{nt.text}</Text>
                  <Text size="caption" color="subtle">
                    {nt.by} · {nt.at.slice(0, 10)}
                  </Text>
                </Box>
              ))}
              <Input
                key={`note:${t.id}`}
                placeholder="Notitie toevoegen…"
                submitLabel="opslaan"
                onSubmit={(v: string) =>
                  v.trim() &&
                  mutate($, pr => {
                    pr.tasks.find(x => x.id === t.id)?.notes.push({ text: v.trim(), by: 'jij', at: now() })
                  })
                }
              />

              <Box flexDirection="row" justifyContent="space-between" alignItems="center" marginTop="xs">
                {t.link?.messageId || t.link?.toolUseId ? (
                  <Button key={`link:${t.id}`} plain label="↪ Naar het gesprek" onPress={() => jumpToChat(t)} />
                ) : (
                  <Text size="caption" color="subtle">Niet aan een bericht gekoppeld</Text>
                )}
                <Button
                  key={`del:${t.id}`}
                  plain
                  dimColor
                  label="Verwijderen"
                  onPress={async () => {
                    await mutate($, pr => {
                      pr.tasks = pr.tasks.filter(x => x.id !== t.id)
                    })
                    $.ui.toast(`Taak ${t.id} verwijderd`)
                  }}
                />
              </Box>
              {t.link?.quote && <Text size="caption" color="subtle" italic>“{t.link.quote}”</Text>}
            </Box>
          )}
        </Box>
      )
    }

    const filters: Filter[] = ['all', 'todo', 'doing', 'blocked', 'done']
    const phaseOptions = p.phases.map(f => ({ value: f.id, label: f.title }))
    const newPhase = p.phases.some(f => f.id === view.newPhase) ? view.newPhase : (p.phases[0]?.id ?? '')
    const anyVisible = p.tasks.some(visible)

    return (
      <Box flexDirection="column" gap="sm">
        {/* Kop */}
        <Box flexDirection="column" gap="xs">
          <Text size="heading" weight="semibold">{p.name}</Text>
          <Box flexDirection="row" alignItems="center" gap="sm">
            {progress(total ? done / total : 0, 'totaal', 180)}
            <Text size="caption" color="subtle" tabular>
              {done} van {total} klaar · {pct(done, total)}
            </Text>
          </Box>
        </Box>

        {/* Zoeken en filteren */}
        <Box flexDirection="column" gap="xs">
          <Input
            key="zoek"
            placeholder="Zoeken in taken, subtaken en notities…"
            value={view.query}
            submitLabel="zoek"
            onInput={(v: string) => setView($, vw => ({ ...vw, query: v }))}
            onSubmit={(v: string) => setView($, vw => ({ ...vw, query: v }))}
          />
          <Box flexDirection="row" alignItems="center" justifyContent="space-between">
            <Select
              key="filter"
              value={view.filter}
              options={filters.map(f => ({
                value: f,
                label: `${f === 'all' ? 'Alle statussen' : `${STATUS_ICON[f]} ${STATUS_LABEL[f]}`} (${count(f)})`,
              }))}
              onSelect={(v: string) =>
                setView($, vw => ({ ...vw, filter: v === 'all' || isStatus(v) ? (v as Filter) : 'all' }))
              }
            />
            {q !== '' || view.filter !== 'all' ? (
              <Button
                key="wis"
                plain
                dimColor
                label="Wissen"
                onPress={() => setView($, vw => ({ ...vw, query: '', filter: 'all' }))}
              />
            ) : null}
          </Box>
        </Box>

        {/* Fases */}
        {p.phases.map(f => {
          const all = p.tasks.filter(t => t.phase === f.id)
          const fd = all.filter(t => t.status === 'done').length
          const shown = all.filter(visible)
          if ((q || view.filter !== 'all') && shown.length === 0) return null
          const closed = view.closedPhases.includes(f.id) && !q
          const blocked = all.filter(t => t.status === 'blocked').length
          return (
            <Box flexDirection="column" gap="xs" marginTop="xs">
              <Button
                key={`fase:${f.id}`}
                plain
                label={f.title}
                onPress={() =>
                  setView($, vw => ({
                    ...vw,
                    closedPhases: vw.closedPhases.includes(f.id)
                      ? vw.closedPhases.filter(x => x !== f.id)
                      : [...vw.closedPhases, f.id],
                  }))
                }
              >
                <Box flexDirection="column" gap="xs">
                  <Box flexDirection="row" gap="xs" alignItems="center">
                    <Text color="subtle">{closed ? '▸' : '▾'}</Text>
                    <Box flexGrow={1}>
                      <Text weight="semibold">{f.title}</Text>
                    </Box>
                    {blocked ? <Text size="caption" color="error">{blocked} geblokkeerd · </Text> : null}
                    <Text size="caption" color="subtle" tabular>
                      {fd}/{all.length}
                    </Text>
                  </Box>
                </Box>
              </Button>
              <Box paddingLeft="md">{progress(all.length ? fd / all.length : 0, f.id)}</Box>
              {!closed && <Box flexDirection="column">{shown.map(renderTask)}</Box>}
              {!closed && all.length === 0 && (
                <Box paddingLeft="md">
                  <Text size="caption" color="subtle">Nog geen taken in deze fase.</Text>
                </Box>
              )}
            </Box>
          )
        })}
        {(q || view.filter !== 'all') && !anyVisible && <Text color="subtle">Geen taken gevonden.</Text>}

        {/* Nieuwe taak */}
        <Box flexDirection="column" gap="xs" marginTop="sm">
          {section('Nieuwe taak')}
          <Select
            key="nieuw-fase"
            value={newPhase}
            options={phaseOptions}
            onSelect={(v: string) => setView($, vw => ({ ...vw, newPhase: v }))}
          />
          <Input
            key="nieuw"
            placeholder="Titel van de taak…"
            submitLabel="toevoegen"
            onSubmit={async (v: string) => {
              if (!v.trim()) return
              let id = ''
              await mutate($, pr => {
                const phase = pr.phases.find(f => f.id === newPhase) ?? ensurePhase(pr, 'Overig')
                id = newTaskId(pr, phase.id)
                pr.tasks.push({
                  id,
                  phase: phase.id,
                  title: v.trim(),
                  status: 'todo',
                  details: '',
                  subtasks: [],
                  criteria: [],
                  dependsOn: [],
                  notes: [],
                })
              })
              await setView($, vw => ({ ...vw, open: [...vw.open, id] }))
              $.ui.toast(`Taak ${id} toegevoegd`)
            }}
          />
        </Box>
      </Box>
    )
  })
}
