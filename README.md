# opencode-plan-progress

OpenCode V2 TUI plugin: displays plan execution progress in the right sidebar (`sidebar.content` slot).

The plugin watches the newest `.superpowers/sdd/<plan>/plan-state*.json` in the current worktree **whose `session_id` matches the active OpenCode session** and renders:

- plan title and `done/total` progress;
- task list with status symbols: `✓` done, `●` in progress, `◐` in review, `!` blocked, `○` pending.

It refreshes once per second and ignores missing or invalid state files.

## Install locally

Copy the plugin directory into OpenCode global plugins:

```sh
mkdir -p ~/.config/opencode/plugins/plan-progress
cp tui.tsx ~/.config/opencode/plugins/plan-progress/tui.tsx
```

A TUI-only plugin in OpenCode V2 must be a directory referenced from `~/.config/opencode/cli.json`:

```json
{
  "$schema": "https://opencode.ai/v2/cli.json",
  "plugins": [
    "/root/.config/opencode/plugins/plan-progress"
  ]
}
```

Run `/reload` in OpenCode TUI (or `opencode reload`) after changing plugin configuration.

## State file

Create `.superpowers/sdd/<plan>/plan-state-<session_id>.json` in the repository worktree (per-session file; do not share one `plan-state.json` between concurrent sessions):

```json
{
  "session_id": "ses_...",
  "plan": "doc/plans/example.md",
  "title": "Example implementation plan",
  "updated_at": "2026-12-22T07:00:00Z",
  "tasks": [
    { "id": "1", "title": "Backend endpoint", "status": "done" },
    { "id": "2", "title": "UI integration", "status": "in_progress" },
    { "id": "3", "title": "Final verification", "status": "pending" }
  ]
}
```

`session_id` is required: take it from `$OPENCODE_SESSION_ID`. Use a per-session filename (`plan-state-<session_id>.json`) so concurrent sessions in the same worktree never overwrite each other. The plugin scans all `plan-state*.json` files and matches `session_id`; if no state matches the active session, the sidebar section stays hidden.

Allowed statuses: `pending`, `in_progress`, `review`, `done`, `blocked`.

If multiple plans have a state file for the same session, the most recently modified matching `plan-state.json` wins. Files with another `session_id` are ignored.

## Agent auto-install

Agents should install/update this plugin before executing any plan:

1. Check `~/.config/opencode/plugins/plan-progress/tui.tsx`.
2. If missing/outdated, clone `https://github.com/OTumanov/opencode-plan-progress` (timeout!), copy `tui.tsx` into `~/.config/opencode/plugins/plan-progress/tui.tsx`.
3. Ensure `"/root/.config/opencode/plugins/plan-progress"` is present in `plugins` inside `~/.config/opencode/cli.json` (preserve other fields).
4. Run `timeout 10 opencode reload` and check that plugin reconciliation has no load errors.
5. Create/update `.superpowers/sdd/<plan>/plan-state.json`; refresh it after every review/approval status change.

## Notes

- Requires OpenCode V2 (`Plugin.define` + `@opencode/plugin/tui`). V1 flat `.tsx` plugins are not loaded by V2.
- The plugin is read-only: it never modifies the state file or repository.
- State file schema is intentionally small so any harness, agent, or script can update it after review/approval.
