# Release gate receipt

- Status: **PASSED** (18 of 18 steps passed)
- Command: `npm run release-gate`
- Started: 2026-12-13T16:51:25.814Z
- Finished: 2026-12-13T16:56:46.636Z (5 min 21 s)
- Commit: `a9a88af713a3bc228288e97391ec08d87f5b3f94` (`a9a88af`), branch `HEAD`, worktree clean
- Runtime: Node v24.22.3, npm 10.9.4, darwin arm64
- Package version: 1.0.0

## Steps

1. PASSED `npm run audit` (5 s) — Fail-closed dependency policy for the root graph
2. PASSED `npm run lint` (29 s) — ESLint with zero warnings allowed
3. PASSED `npm run typecheck` (21 s) — TypeScript without emit
4. PASSED `npm run test:coverage` (3 min 2 s) — Vitest suite with coverage thresholds
5. PASSED `npm run build` (17 s) — Production plugin bundle (generic channel disabled)
6. PASSED `npm run check:ui-bundle` (211 ms) — Inline UI bundle budget
7. PASSED `npm run test:production-ui` (3 s) — Production UI smoke test against dist/
8. PASSED `npm run report:dead-code` (11 s) — Exports without a production reference
9. PASSED `npm run verify:wada` (289 ms) — Pinned Wada corpus matches upstream
10. PASSED `npm run verify:color-foundations` (230 ms) — Color-foundation evidence ledger is current
11. PASSED `npm run assert:artifacts` (368 ms) — Production artifacts, manifests, and licenses
12. PASSED `npm run verify:generic-sanitization` (7 s) — No rejected private identifier in the tree
13. PASSED `npm run build:generic-candidate` (17 s) — Candidate bundle (generic channel candidate)
14. PASSED `npm run check:generic-candidate-ui-bundle` (228 ms) — Candidate UI bundle budget
15. PASSED `npm run test:generic-candidate-ui` (8 s) — Candidate UI smoke test
16. PASSED `npm run assert:generic-candidate-artifacts` (407 ms) — Candidate artifacts and manifest
17. PASSED `npm run verify:no-third-party-brands` (3 s) — No third-party brand used as a development source in the tree or either built bundle
18. PASSED `npm run verify:generic-source-benchmark` (18 s) — Bounded generic source benchmark

## Artifacts

- `dist/code.js`: 221,097 bytes, SHA-256 `7b6c089cbe9876a17945ed1fc2ca1aef81ed2474513049e3d261b0378d7c3d37`
- `dist/ui.html`: 266,324 bytes, SHA-256 `80faf8712c722cf7d68fa45506b78d4cc267e47bf5724080d8decbe8840ee004`
- `figma-candidate/dist/code.js`: 1,214,118 bytes, SHA-256 `cbc5533f51fd5bcd6b884a0ee0ae87dde8420489919793f36284e849b6dd5430`
- `figma-candidate/dist/ui.html`: 421,846 bytes, SHA-256 `468e465359384804ff1ef9493dbc7be5767039e8e26a4e358adbaa201d91db8a`

## Generic color builder channels

- `dist/GENERIC_COLOR_BUILDER_CHANNEL.json`: channel `disabled`, qualified `false`
- `figma-candidate/dist/GENERIC_COLOR_BUILDER_CHANNEL.json`: channel `candidate`, qualified `false`

Reproduce with `npm run release-gate` on Node 22 and again on Node 24; commit both receipts.
