# Release gate receipt

- Status: **FAILED** (3 of 18 steps passed)
- Command: `npm run release-gate`
- Started: 2026-12-13T16:47:53.547Z
- Finished: 2026-12-13T16:51:02.278Z (3 min 9 s)
- Commit: `a9a88af713a3bc228288e97391ec08d87f5b3f94` (`a9a88af`), branch `HEAD`, worktree clean
- Runtime: Node v24.22.3, npm 10.9.4, darwin arm64
- Package version: 1.0.0

## Steps

1. PASSED `npm run audit` (896 ms) — Fail-closed dependency policy for the root graph
2. PASSED `npm run lint` (10 s) — ESLint with zero warnings allowed
3. PASSED `npm run typecheck` (7 s) — TypeScript without emit
4. FAILED `npm run test:coverage` (2 min 51 s) — Vitest suite with coverage thresholds
5. SKIPPED `npm run build` (not run) — Production plugin bundle (generic channel disabled)
6. SKIPPED `npm run check:ui-bundle` (not run) — Inline UI bundle budget
7. SKIPPED `npm run test:production-ui` (not run) — Production UI smoke test against dist/
8. SKIPPED `npm run report:dead-code` (not run) — Exports without a production reference
9. SKIPPED `npm run verify:wada` (not run) — Pinned Wada corpus matches upstream
10. SKIPPED `npm run verify:color-foundations` (not run) — Color-foundation evidence ledger is current
11. SKIPPED `npm run assert:artifacts` (not run) — Production artifacts, manifests, and licenses
12. SKIPPED `npm run verify:generic-sanitization` (not run) — No rejected private identifier in the tree
13. SKIPPED `npm run build:generic-candidate` (not run) — Candidate bundle (generic channel candidate)
14. SKIPPED `npm run check:generic-candidate-ui-bundle` (not run) — Candidate UI bundle budget
15. SKIPPED `npm run test:generic-candidate-ui` (not run) — Candidate UI smoke test
16. SKIPPED `npm run assert:generic-candidate-artifacts` (not run) — Candidate artifacts and manifest
17. SKIPPED `npm run verify:no-third-party-brands` (not run) — No third-party brand used as a development source in the tree or either built bundle
18. SKIPPED `npm run verify:generic-source-benchmark` (not run) — Bounded generic source benchmark

## Artifacts

- `dist/code.js`: 221,097 bytes, SHA-256 `7b6c089cbe9876a17945ed1fc2ca1aef81ed2474513049e3d261b0378d7c3d37`
- `dist/ui.html`: 266,324 bytes, SHA-256 `80faf8712c722cf7d68fa45506b78d4cc267e47bf5724080d8decbe8840ee004`
- `figma-candidate/dist/code.js`: 1,214,118 bytes, SHA-256 `cbc5533f51fd5bcd6b884a0ee0ae87dde8420489919793f36284e849b6dd5430`
- `figma-candidate/dist/ui.html`: 421,846 bytes, SHA-256 `468e465359384804ff1ef9493dbc7be5767039e8e26a4e358adbaa201d91db8a`

## Generic color builder channels

- `dist/GENERIC_COLOR_BUILDER_CHANNEL.json`: channel `disabled`, qualified `false`
- `figma-candidate/dist/GENERIC_COLOR_BUILDER_CHANNEL.json`: channel `candidate`, qualified `false`

Reproduce with `npm run release-gate` on Node 22 and again on Node 24; commit both receipts.
