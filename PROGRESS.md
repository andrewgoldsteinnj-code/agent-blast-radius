# Progress

## Dec 5, 2026: v0.1 (session 1)
- Repo created (private, andrewgoldsteinnj-code/agent-blast-radius) after Andrew picked this as the first MCP and agent security build.
- Built the config checker, analyzer (score, trifecta, cuts), layout, SVG renderer, page and three fictional samples.
- Secure template from the Identity Lab: CI with tests, gitleaks and OSV gate; SHA-pinned Actions; read-only token; CODEOWNERS; Dependabot; Stop hook.
- 36 tests pass; `tsc` clean on src/. Page checked in headless Chromium: no console errors, a markup label stays text, bad JSON shows an error.

## Dec 5, 2026: v0.2 (session 2)
- Added the Identity Lab's researcher as two samples: as enforced (5, low) and without the allowlist, hypothetical (20, low). Mapping in DECISIONS D7.
- Tests pin both results and check the enforced sample has only the lab's read tools. 37 tests pass; `tsc` clean.

## Dec 6, 2026: shared AppSec pipeline (D8)
- CI's gitleaks and OSV jobs replaced by one call to appsec-pipeline at 48f21b9, which also adds Semgrep and an SBOM. `scripts/osv_gate.py` removed. A hygiene test checks the pinned call.
- Dry run of the pipeline on this branch with the real pinned tools (local stand-in for the runner): gitleaks no leaks, OSV no findings in `package-lock.json`, Semgrep 0 findings. Not yet run on GitHub: Actions is blocked by an account billing message.
