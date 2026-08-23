# AgentSpec v0.1 — Repo Intelligence CLI

> **Status:** Released & Verified  
> **Milestone:** v0.1 Complete  
> **Repository:** [AgentSpec](file:///d:/agentspec)

---

## 1. Overview & Vision

**AgentSpec** is a CLI-first compiler that translates natural language developer intent into scoped, verified AI-agent instructions grounded in real repository intelligence rather than guesswork.

### v0.1 Goal:
Extract high-signal, accurate, structured facts about a repository without relying on AI, generating a token-efficient **Markdown Context Bundle** and machine-readable **JSON Repository Model**.

---

## 2. Core Capabilities

### ⚡ Comprehensive AST Symbol Extraction (ESM + CommonJS)
- **ES Modules:** `export function`, `export const`, `export default`, `export class`, `export interface`, `export type`, `export enum`.
- **CommonJS Patterns:**
  - `module.exports = { a, b, c: () => {} }` (with resolution back to local declarations).
  - `module.exports = SomeClass` / `module.exports = myFunc` (default-equivalent exports).
  - `exports.foo = ...` / `module.exports.foo = ...` (named exports).
  - `require('...')` and `const { a } = require('...')` extracted for dependency graph analysis.
- Extracts typed signatures, parameter defaults, and JSDoc documentation.

### 🔍 Monorepo & Multi-Package Stack Detection
- Detects single-repo and multi-package / monorepo layouts (`client/`, `server/`, `packages/*`, `apps/*`, `services/*`).
- Identifies combinations like **React + Vite** frontend and **Express** CommonJS backend in sibling directories.
- Details per-package language and frameworks in the context bundle.

### 🛡️ Security Blocklist & Non-Source Exclusions
- Built-in blocklist for credentials: `*serviceAccount*.json`, `*.pem`, `*.key`, `*credentials*`, `*.env*`, `firebase-adminsdk*`, `*secret*`.
- Filters out non-source runtime folders: `uploads/`, `dist/`, `build/`, `out/`, `coverage/`, `.next/`, `tmp/`, `temp/`.
- Filters media and binary files (`.png`, `.jpg`, `.pdf`, `.zip`, `.mp4`) from the source tree listing.
- Reports `"N sensitive files excluded by default policy"`.

---

## 3. CLI Usage Guide

```powershell
# Scan current repository
agentspec scan .

# Scan monorepo or specific folder
agentspec scan tests/fixtures/sample-monorepo

# Stream machine-readable JSON to stdout
agentspec scan . --json

# Save to custom output file
agentspec scan . --output repo-context.md
```

---

## 4. Verification

```powershell
npm test
```
```text
 ✓ tests/detector.test.ts (1 test)
 ✓ tests/scanner.test.ts (1 test)
 ✓ tests/ast-extractor.test.ts (1 test)
 ✓ tests/import-graph.test.ts (1 test)
 ✓ tests/monorepo-cjs.test.ts (6 tests)
 ✓ tests/benchmark.test.ts (1 test)
 ✓ tests/bundler.test.ts (1 test)
 ✓ tests/fixtures-scan.test.ts (3 tests)

 Test Files  8 passed (8)
      Tests  15 passed (15)
```
- **Type Checking:** Clean pass (`npm run lint` / `tsc --noEmit`).
- **Production Build:** ESM + DTS generated via `tsup` (`npm run build`).
