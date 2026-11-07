---
name: demo-blobs
description: Prepare a Herdr Blobs demo in a workspace with real interactive agents and subagents investigating the Herdr codebase. Use when preparing or resetting a Blobs demonstration.
---

# Demo blobs

Launch real agents with one-line investigation prompts. Reuse the Herdr codebase's workspace, creating it only when missing. Default to six top-level agents plus two subagents unless the user specifies another count. Keep investigations read-only and leave the demo open.

## Prepare the workspace

1. Read `herdr-app --skill`, `hc --skill`, and `herdr-app commands`. Inspect `herdr-app ls` and `herdr-app status`.
2. Locate the Herdr codebase from existing space folders or local checkouts and confirm its identity from repository files. Use that checkout as every agent's working directory. Resolve the Blobs repository separately from this skill's location; it contains the layout and mods, not necessarily the Herdr app/core source. If the Herdr checkout cannot be found, ask for its path.
3. Match an existing local space by its resolved folder path. Reuse it even when another space is active. If missing, create a space named `Herdr` with `space.new`, the checkout as `folder`, and the first agent as its initial tab. Otherwise create the first agent with `tab.new` and an explicit `space` ID. Record every created space, tab, and terminal ID outside the repository as soon as it is returned. Preserve existing tabs.
4. Read the installed app guide before changing installed mods. Ensure this repository's Blobs mods and layout are installed, preserving unrelated customizations. Run `herdr-app check <installed blob-garden directory>` and switch to `blobs` with `layout.switch`.

## Start real investigations

Use interactive agents installed on the machine, with their configured models. Codex requires `--no-daemon`. Start each top-level agent in a named tab in the destination space with an explicit `folder` and `argv`; include its one-line prompt in the initial launch. Use the remaining prompts with `tab.new` after the first launch. Six concise examples follow; adapt topics to the source actually present:

- `Investigate how Herdr discovers agent status and updates the UI; read-only, report key files and findings.`
- `Investigate Herdr terminal creation and lifetime; read hc --skill, launch one interactive read-only hc child to trace cleanup and report back via hc send, collect findings, and leave both terminals open.`
- `Investigate Herdr space and tab persistence; read hc --skill, launch one interactive read-only hc child to trace restore behavior and report back via hc send, collect findings, and leave both terminals open.`
- `Investigate how Herdr loads mods and handles reload failures; read-only, report key files and findings.`
- `Investigate Herdr context usage tracking and its limits; read-only, report key files and findings.`
- `Investigate Herdr layout switching and keyboard focus; read-only, report key files and findings.`

### Subagents

Include real hc child terminals, not merely extra top-level tabs. Assign two parents one child each. For smaller demos, assign both children to one parent. Each parent's initial prompt must explicitly authorize its child and keep the whole prompt on one line. Each child gets one focused, read-only, one-line task and no further delegation.

Have those parents read `hc --skill` and start children themselves with `hc run --bg --name <unique-name> --cwd <Herdr checkout> <interactive-agent> <one-line-task>`. This preserves the actual parent relationship through `HC_TERMINAL_ID`. Include `--no-daemon` for Codex children. Tell parents to collect their child's findings and leave its terminal available for the demo. Child prompts should name the parent terminal as their `hc send` report destination. Keep children under their parents without creating separate tabs for them.

Verify actual child creation with `hc ls`, `hc get`, and `herdr-app ls`, which includes `sub_agents`. Record child terminal IDs and their parent IDs alongside the top-level sessions. If delegation did not happen, read the parent's terminal and steer it with a one-line follow-up. Report any blocked or unavailable delegation honestly.

## Verify and leave open

Check each agent with `hc get` and `hc read`. A successful terminal launch alone does not prove its prompt arrived or work began. Resolve startup readiness before resending a task, and read first to avoid duplicate delivery. Use `hc wait` when waiting for agents.

Use real status, context telemetry, and rarity. The existing `demo/workspace.mjs` defaults to scripted sessions, while its live mode supplies synthetic visual overrides and forbids delegation; launch directly for this workflow. Do not fabricate context sizes or states to fill the garden. If needed, set garden zoom to 60% using a zoom-only demo label on one new terminal:

```sh
hc label <terminal> 'blob.demo={"run":"<unique-demo-run>","zoom":0.6}'
```

Select the destination space and an agent tab. Inspect `herdr-app status`, capture `herdr-app shot /tmp/demo-blobs.png`, and view the image. Confirm the recorded top-level agents and their real subagents appear in the intended workspace. Confirm the garden's 60% control if applied; app-wide zoom is separate. Agent work can finish naturally; leave terminals open and available for follow-up.

Report the destination space, top-level agent count, subagent count, and any verification limits. For reset or removal, close only recorded demo tabs with `tab.close` and `confirmed: true`, then check for surviving recorded children and clean those up with `hc kill` and `hc rm`. Preserve the destination space and unrelated sessions. On partial failure, use the saved IDs to clean up only this run's sessions.
