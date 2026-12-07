export type Status = 'todo' | 'doing' | 'blocked' | 'done'

export type Subtask = { id: string; title: string; done: boolean }

export type Note = { text: string; by: 'jij' | 'Claude'; at: string }

export type TaskLink = {
  /** id van het gebruikersbericht waarin de taak besproken werd */
  messageId?: string
  /** tool_use_id van Claude's aanroep die de taak aanmaakte of bijwerkte */
  toolUseId?: string
  /** korte aanhaling uit dat bericht */
  quote?: string
}

export type Task = {
  id: string
  phase: string
  title: string
  status: Status
  details: string
  subtasks: Subtask[]
  criteria: string[]
  dependsOn: string[]
  notes: Note[]
  link?: TaskLink
}

export type Phase = { id: string; title: string }

export type Project = { name: string; phases: Phase[]; tasks: Task[] }

export type Filter = Status | 'all'

export type View = {
  query: string
  filter: Filter
  open: string[]
  closedPhases: string[]
  newPhase: string
}

declare module 'claude-code' {
  interface PluginState {
    takenlijst: { project: Shaped<Project | null>; view: Shaped<View> }
  }
}
