# AgentSpec — Full Project Roadmap (v0.1 → Future)

A CLI-first compiler that turns natural language developer intent into scoped, verified AI-agent instructions — grounded in real repository intelligence rather than guesswork.

---

## 0. Core Thesis

Every AI coding agent today (Claude Code, Cursor, Copilot) either:
- dumps too much repo context into the prompt (expensive, noisy), or
- dumps too little (agent hallucinates structure it can't see), or
- has no concept of **scope** (what it's allowed to touch) or **blast radius** (what breaks downstream).

AgentSpec sits *in front of* these agents as a compiler: it takes "add rate limiting to the auth service" and turns it into a precise, scoped, verifiable task spec — then hands that spec to whichever agent you use (Claude Code, Cursor, a raw MCP client, or a human reading Markdown).

**You are not building another coding agent. You are building the layer that makes any coding agent safer and more accurate.** This distinction matters for positioning — you're infrastructure, not a competitor to Claude Code/Cursor.

---

## 1. Phased Roadmap

### v0.1 — Repo Intelligence CLI (no AI at all)
**Goal:** prove you can extract accurate, structured facts about a real repo.

- Node.js/TypeScript CLI (`agentspec scan`)
- Walk filesystem, respect `.gitignore`
- Parse `package.json` → detect framework (Express, Next, React, etc.)
- Git integration: current branch, recent commits, uncommitted diff (via `simple-git`)
- Basic AST parsing (JS/TS only, via `ts-morph` or `@babel/parser`) → list of exported symbols, function signatures per file
- Import graph (via `madge` or custom resolver) → which files import which
- Output: a structured **Markdown context bundle** for a given folder/file
- **Test target:** run it against your own Ozrit microservices repo and see if the output is actually useful to paste into Claude/ChatGPT manually

*This alone is a shippable, useful tool even with zero AI in it. Don't skip this step to rush toward the "cool" parts.*

### v0.2 — Scope Engine + basic Verifier
**Goal:** add guardrails around what gets touched.

- Config file (`agentspec.config.json`) defining:
  - `allowed`: glob patterns agent can edit
  - `readonly`: glob patterns agent can read but not edit
  - `blocked`: globs agent should never see (`.env`, `secrets/`, `node_modules`)
- Verifier v1:
  - `git diff` after agent run → list of changed files
  - Compare changed files against scope config → flag violations
  - Run `tsc --noEmit` (or repo's typecheck script) → pass/fail
  - Run existing test command if defined in `package.json` → pass/fail
- Output: a **Result Report** (Markdown or JSON) — did the agent stay in scope, did it typecheck, did tests pass

*This is where the product starts feeling different from "just prompt Claude with repo context."*

### v0.3 — Intent Engine (first real AI integration)
**Goal:** convert fuzzy natural language into a structured task spec.

- Take a raw prompt: `"add rate limiting to auth service"`
- Call an LLM (Claude via API) with the repo context bundle from v0.1 as grounding
- Output structured JSON: target files/modules, task type (feature/fix/refactor), estimated scope, clarifying questions if ambiguous
- **This is the hardest, highest-risk part of the whole project.** Budget real iteration time here — you will need eval cases (a set of "prompt → repo → expected scope" pairs) to know if it's actually working, not just vibes-testing.
- Start narrow: support only single-service, single-language (JS/TS) repos first.

### v0.4 — Context Selector ("minimum sufficient context")
**Goal:** don't send the whole repo to the agent — send exactly what's needed.

- Given the Intent Engine's target files, walk the import graph outward (1-2 hops) to include direct dependencies/callers
- Rank by relevance (direct match > imported by > imports)
- Cap by token budget — this is where you start thinking about context economics, not just correctness
- This stage is genuinely where most competitors (CodeGraph, GitNexus, Augment) invest heavily — yours doesn't need to beat them on scale, just be *good enough* for single-repo, small-to-medium codebases (your realistic v1 market)

### v0.5 — Compiler: Markdown + MCP output targets
**Goal:** make AgentSpec's output consumable by real tools.

- Markdown target: human-readable task brief (for pasting into any chat-based agent)
- MCP target: expose AgentSpec itself as an MCP server, so Claude Code/Antigravity/Cursor can call it directly as a tool ("get scoped context for this task") instead of you copy-pasting
- This is the point where the product becomes genuinely usable in a real dev workflow instead of a side CLI

### v0.6 — Blast Radius Engine (basic, single-repo only)
**Goal:** answer "what else does this change affect?" before the agent runs.

- Given target files, compute reverse-dependency (who imports/calls this) up to N hops
- Surface: "this function is called from 6 places across 3 files" before the agent touches it
- Keep this single-repo only for a long time — cross-repo blast radius (what CodeGraph/Riftmap are chasing) is a much bigger, more resourced problem; don't compete there yet

### v0.7 — Policy layer + richer Verifier
**Goal:** make the verifier opinionated, not just pass/fail.

- Custom policy rules (e.g., "no new dependencies without approval", "no changes to billing/ without a second review flag")
- Richer diff analysis: not just "did it typecheck" but "did it change function signatures that are used elsewhere"

---

## 2. What You Explicitly Should NOT Try to Build Early

- Multi-language support beyond JS/TS (tree-sitter integration is a real project on its own — defer)
- Cross-repo dependency graphs at org scale (this is what raised-$252M competitors are solving with Rust + custom DBs — not a solo v1 goal)
- A GUI/dashboard (CLI + Markdown/MCP output is enough for a technical early audience)
- Enterprise auth/permissions/audit trail (that's Augment/JetBrains Context territory — not your ICP yet)

---

## 3. Realistic Timeline (nights/weekends, full-time job)

| Phase | Rough effort | What "done" looks like |
|---|---|---|
| v0.1 | 2-4 weeks | `agentspec scan ./src` produces a useful Markdown bundle on a real repo |
| v0.2 | 2-3 weeks | Scope violations get caught after a manual agent run |
| v0.3 | 4-8 weeks (hardest part) | Intent Engine correctly scopes 70%+ of your own test prompts |
| v0.4 | 2-3 weeks | Context bundles are noticeably smaller/more relevant than "whole repo" |
| v0.5 | 2-3 weeks | Claude Code/Antigravity can call AgentSpec as an MCP tool |
| v0.6 | 3-4 weeks | Blast radius warning shows up before a risky change |
| v0.7+ | ongoing | Policy rules, richer reports, whatever real usage tells you matters |

Total to a genuinely useful v0.5 (Markdown + MCP output): roughly **4-6 months** at solo, part-time pace — assuming the Intent Engine doesn't eat more time than budgeted (it usually does).

---

## 4. How You'll Know It's Working (not just "cool")

Don't move to the next version until the current one passes this bar:
- v0.1: you personally prefer using it over manually copy-pasting files into Claude
- v0.2: it's caught at least one real scope violation you would have missed
- v0.3: on 10 of your own real Ozrit tasks, the Intent Engine's scoping matches what you'd have picked manually, 7+ times
- v0.5: you use AgentSpec + Claude Code/Antigravity together for a real task at work, and it's faster than not using it

If any of these bars aren't cleared, that's a signal to fix the current stage, not add more diagram boxes.

---

## 5. Positioning Reminder

You are not trying to out-build CodeGraph, Augment, or JetBrains Context in 2026. Your realistic wedge:
- **Solo devs and small teams** using Claude Code/Cursor/Antigravity who want lightweight scoping without an enterprise tool
- **Single-repo, JS/TS-first** — own that niche cleanly before expanding
- **Compiler abstraction** (one spec → Markdown/MCP/multiple agent targets) as the differentiator, since most competitors are locked to one agent or one context format

The market research showed this space is crowded on the "repo intelligence" layer specifically. Your genuine white space is the **intent → scope → verify pipeline as one coherent tool**, not any single layer of it.
