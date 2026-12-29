# Progress

## Dec 5, 2026: v0.1 (session 1)
- Repo created (private, andrewgoldsteinnj-code/agent-blast-radius) after Andrew picked this as the first MCP and agent security build.
- Built the config checker, analyzer (score, trifecta, cuts), layout, SVG renderer, page and three fictional samples.
- Secure template from the Identity Lab: CI with tests, gitleaks and OSV gate; SHA-pinned Actions; read-only token; CODEOWNERS; Dependabot; Stop hook.
- 36 tests pass; `tsc` clean on src/. Page checked in headless Chromium: no console errors, a markup label stays text, bad JSON shows an error.

## Dec 5, 2026: v0.2 (session 2)
- Added the Identity Lab's researcher as two samples: as enforced (5, low) and without the allowlist, hypothetical (20, low). Mapping in DECISIONS D7.
- Tests pin both results and check the enforced sample has only the lab's read tools. 37 tests pass; `tsc` clean.

## Dec 6, 2026: v0.3 agent chains (session 3)
- Config takes several agents (`agents`, each with its servers); the v0.1 `agent` shorthand still loads.
- Analyzer follows untrusted text through shared stores, checks the trifecta per agent, adds CHAINED_INPUT, and cuts across agents (DECISIONS D9).
- Page: per-agent legs table, chain stores dashed on the graph. New fictional sample: support triage and refunds (72, high; cutting email_customer takes it to 27).
- 48 tests pass (37 before, plus 11 for chains and the new config checks); `tsc` clean. Headless Chromium: no console errors, chain sample and the old shorthand both render.
## Dec 6, 2026: shared AppSec pipeline (D8)
- CI's gitleaks and OSV jobs replaced by one call to appsec-pipeline at 48f21b9, which also adds Semgrep and an SBOM. `scripts/osv_gate.py` removed. A hygiene test checks the pinned call.
- Dry run of the pipeline on this branch with the real pinned tools (local stand-in for the runner): gitleaks no leaks, OSV no findings in `package-lock.json`, Semgrep 0 findings. Not yet run on GitHub: Actions is blocked by an account billing message.

## Dec 6, 2026: the Identity Lab run (session 4)
- Mapped the lab's researcher and writer, with the doc-id handoff, from lab main at 2f25ad6 into one file and added it as a sample: 27, medium, no trifecta, UNTRUSTED_TO_EGRESS on the writer through the handoff.
- Compared with the lab's red team report in docs/identity-lab-run.md: matches RT-01's path and the allowlist result; can't show RT-01's id filter or RT-02 (token issuance). Gaps listed there and in NEXT.md.
- DECISIONS D10; D8 moved above D9 so the list reads in order. 50 tests pass; `tsc` clean. Page checked in headless Chromium.

## 2026-12-07: local check
- Added `scripts/check.sh` (copied from appsec-pipeline PR #3) and `.appsec-check.env`: tests, gitleaks, OSV-Scanner and Semgrep run on the developer machine with the same pins and gates as CI. CI is unchanged. Ran it here: all stages PASS (Semgrep through a sandbox-only docker wrapper for the egress proxy CA, not in the repo).

## 2026-12-07: MCP client config importer (D11)
- New "import a Claude Desktop or Cursor config (draft)" button on the page, backed by `src/importer.ts`. Names only; no value, argument or URL is copied. 6 new tests (56 pass), `tsc` clean. Checked in headless Chromium: import works, a bad file shows an error, no console errors, the planted token is not in the editor.

## Sample links (Dec 7, 2026)
- `#sample=N` opens built-in sample N (DECISIONS D12). `sampleFromHash` is in `src/samples.ts` with `tests/samples.test.ts`; checked in headless Chromium (links, bad links, picker updates the hash). 59 tests pass. No Pages workflow added: the repo is private, and the GitHub-owned Pages actions could not be looked up from this session to pin them.

## 2026-12-07: recorded demo
- Added `demo/`: a video of about 1 minute 40 seconds (synthetic voice, closed captions, a second copy with captions burned in) and a click-through page. The recording checks the 75 to 30 and 72 scores against the page and the network log against the page's own address.

## 2026-12-16: portfolio wording cleanup
- Reworded the local checks paragraph in the README.

## 2026-12-16: CI pin fix
- ci.yml pinned the shared appsec workflow to 48f21b9, which no longer exists after appsec-pipeline's history rewrite (Dec 10), so every CI run failed before any job started. Re-pinned to d133d66, the commit the other repos use. DECISIONS D8 updated. Same stale pin is still in agent-honeypot.

## 2026-12-29: phone layout
- At 390 px wide the page scrolled sideways by 102 px (172 px at 320 px): the sample picker was as wide as its longest name, and the findings table had no-wrap cells. The graph was also too small to read there (labels about 4 px).
- `site/style.css`: the picker and buttons shrink to the screen. On narrow screens each findings row stacks (points and rule on one line, the reason below), and the graph sits in a box that scrolls sideways at a readable size (labels about 11 px).
- `src/main.ts`: the graph and the agent table go in a `scrollBox` (labelled, and a keyboard can focus it and scroll it). No analysis rule changed, so no score changed and DECISIONS needs no entry.
- Checked in headless Chromium at 1280, 768, 641, 640, 390, 360 and 320 px on all seven samples: no sideways page scroll, no console errors, no request to another host. The five-column agent table scrolls inside its box at 320 px. Arrow keys scroll the graph box. Not tried on real phones (README known limits).
- 63 tests pass (4 new in `tests/phone-layout.test.ts`; they read the CSS and `main.ts` as text and do not lay anything out). `tsc` clean. `scripts/check.sh --skip sast`: tests, secrets and deps PASS. Docker was not available, so Semgrep ran from pip with the same packs and the same gate: no blocking findings.
