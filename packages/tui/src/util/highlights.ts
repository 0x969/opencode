import type { Storage } from "../context/storage"

export type HighlightsInput = {
  readonly version: string
  /** Number of highlights embedded in this build. */
  readonly count: number
  /** Whether this user has used the TUI before, so a first run with no state is still an update. */
  readonly history: boolean
}

type State = { seen?: string }

/**
 * Decides what to do with the current release's highlights: `show` opens the dialog and records the version,
 * `record` marks a version seen silently, and `none` leaves the state untouched. Only stable and dev releases count.
 */
export function decide(input: HighlightsInput & { readonly seen?: string }) {
  const current = releaseVersion(input.version)
  if (!current) return "none"
  const parsedSeen = input.seen === undefined ? undefined : releaseVersion(input.seen)
  const seen = parsedSeen?.channel === current.channel ? parsedSeen : undefined
  if (!seen && !input.history) return "record"
  if (seen && !newer(current.parts, seen.parts)) return "none"
  return input.count > 0 ? "show" : "record"
}

/**
 * Applies the decision inside the locked storage update, so only one of several TUIs starting together shows the
 * dialog. Resolves to whether this TUI should show it.
 */
export async function claim(storage: Storage, input: HighlightsInput) {
  const [state, update] = storage.store<State>("highlights", { initial: {} })
  if (decide({ ...input, seen: state.seen }) === "none") return false
  const result = { action: "none" as ReturnType<typeof decide> }
  await update((draft) => {
    result.action = decide({ ...input, seen: draft.seen })
    if (result.action !== "none") draft.seen = input.version
  })
  return result.action === "show"
}

function releaseVersion(version: string) {
  const stable = version.match(/^(\d+)\.(\d+)\.(\d+)$/)
  if (stable) return { channel: "latest" as const, parts: stable.slice(1).map(Number) }
  const dev = version.match(/^0\.0\.0-dev-(\d+)(?:\.(\d+))?$/)
  if (dev) return { channel: "dev" as const, parts: [Number(dev[1]), dev[2] ? Number(dev[2]) : 1] }
}

function newer(current: number[], seen: number[]) {
  const index = current.findIndex((part, index) => part !== seen[index])
  return index !== -1 && current[index] > seen[index]
}