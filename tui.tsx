/**
 * Plan progress — правый сайдбар OpenCode V2: этапы выполнения плана.
 * Читает самый свежий `.superpowers/sdd/<plan>/plan-state.json` в рабочем дереве.
 *
 * @jsxImportSource @opentui/solid
 */
import { Plugin } from "@opencode/plugin/tui"
import { createSignal, createEffect, onCleanup, Show, For } from "solid-js"
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"

type TaskStatus = "pending" | "in_progress" | "review" | "done" | "blocked"
type PlanTask = { id: string; title: string; status: TaskStatus }
type PlanState = { session_id?: string; title?: string; plan?: string; tasks?: PlanTask[]; updated_at?: string }
type Tone = "muted" | "success" | "warning" | "error" | "accent"

function joinPath(root: string, ...parts: string[]): string {
  return root.replace(/\/+$/, "") + "/" + parts.join("/")
}

function findLatestState(root: string | undefined, sessionID: string | undefined): PlanState | null {
  const dir = root ? root.replace(/\/+$/, "") : ""
  const sid = String(sessionID || "").trim()
  if (!dir || !sid) return null
  const base = joinPath(dir, ".superpowers", "sdd")
  if (!existsSync(base)) return null
  let bestState: PlanState | null = null
  let bestMtime = -1
  try {
    for (const planName of readdirSync(base)) {
      const planDir = joinPath(base, planName)
      let entries: string[]
      try {
        entries = readdirSync(planDir)
      } catch {
        continue
      }
      for (const fileName of entries) {
        if (!fileName.startsWith("plan-state") || !fileName.endsWith(".json")) continue
        const path = joinPath(planDir, fileName)
        const mtime = statSync(path).mtimeMs
        if (mtime <= bestMtime) continue
        try {
          const state = JSON.parse(readFileSync(path, "utf8")) as PlanState
          if (!state || !Array.isArray(state.tasks)) continue
          if (String(state.session_id || "").trim() !== sid) continue
          bestMtime = mtime
          bestState = state
        } catch {
          /* ignore invalid state files; try other plans */
        }
      }
    }
  } catch {
    return null
  }
  return bestState
}

function statusIcon(status: TaskStatus): { icon: string; tone: Tone } {
  switch (status) {
    case "done":
      return { icon: "✓", tone: "success" }
    case "in_progress":
      return { icon: "●", tone: "accent" }
    case "review":
      return { icon: "◐", tone: "warning" }
    case "blocked":
      return { icon: "!", tone: "error" }
    default:
      return { icon: "○", tone: "muted" }
  }
}

function clip(text: string, max = 42): string {
  const clean = String(text || "").replace(/\s+/g, " ").trim()
  return clean.length > max ? clean.slice(0, max - 1) + "…" : clean
}

function themeTokens(context: any): any {
  const raw = context?.theme
  if (typeof raw === "function") return raw() ?? {}
  return raw ?? {}
}

function tokenColor(tokens: any, tone: Tone): any {
  const text = tokens?.text ?? {}
  const base = text.base ?? text ?? tokens?.text ?? ""
  const muted = text.muted ?? tokens?.textMuted ?? base
  if (tone === "muted") return muted
  if (tone === "success") return tokens?.success?.base ?? tokens?.success ?? base
  if (tone === "warning") return tokens?.warning?.base ?? tokens?.warning ?? base
  if (tone === "error") return tokens?.error?.base ?? tokens?.error ?? base
  return tokens?.accent?.base ?? tokens?.accent ?? tokens?.primary?.base ?? tokens?.primary ?? base
}

function PlanView(props: { context: any; sessionID: string }) {
  const theme = () => themeTokens(props.context)
  const [state, setState] = createSignal<PlanState | null>(null)

  const update = () => {
    let loc: any = props.context.location
    if (!loc) {
      try {
        loc = props.context.data.location.default()
      } catch {
        loc = undefined
      }
    }
    const root = loc?.worktree ?? loc?.directory ?? process.cwd()
    setState(findLatestState(root, props.sessionID))
  }

  createEffect(() => {
    props.sessionID
    update()
  })
  const timer = setInterval(update, 1000)
  onCleanup(() => clearInterval(timer))

  const color = (tone: Tone) => tokenColor(theme(), tone)
  const textColor = () => {
    const t = theme()
    return t?.text?.base ?? t?.text ?? ""
  }
  const mutedColor = () => tokenColor(theme(), "muted")

  const tasks = () => state()?.tasks ?? []
  const done = () => tasks().filter((t) => t.status === "done").length

  return (
    <Show when={state()}>
      <box flexDirection="column" gap={0}>
        <text fg={color("muted")}>
          <span style={{ fg: color("muted") }}>Этапы плана </span>
          <span style={{ fg: color("success") }}>
            {done()}/{tasks().length}
          </span>
        </text>
        <Show when={state()?.title}>
          <text fg={textColor()}>{clip(state()?.title || "", 56)}</text>
        </Show>
        <For each={tasks()}>
          {(task) => {
            const info = statusIcon(task.status)
            return (
              <text fg={color(info.tone)}>
                <span style={{ fg: color(info.tone) }}>{info.icon} </span>
                <span style={{ fg: task.status === "done" ? mutedColor() : textColor() }}>
                  {clip(task.title, 40)}
                </span>
              </text>
            )
          }}
        </For>
      </box>
    </Show>
  )
}

export default Plugin.define({
  id: "plan.progress",
  setup(context) {
    context.ui.slot({
      append: "sidebar.content",
      render: (props) => <PlanView context={context} sessionID={props.sessionID} />,
    })
  },
})
