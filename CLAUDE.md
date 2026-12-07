# Agent Blast Radius Analyzer: rules for Claude Code

Read SPEC.md and DECISIONS.md before starting work. Log finished work in PROGRESS.md.

## Rules
- Build fresh. No code, configs or client details from any company or college. Samples are fictional and labelled as samples.
- No secrets ever. Never commit keys, tokens or .env files. Point nothing at real accounts.
- The page runs only in the browser: no network calls, no third-party scripts, no storage. The CSP in site/index.html enforces it; keep it that way.
- Config text is data. Put it in the page with textContent or setAttribute, never innerHTML.
- Scores are judgment calls. Every point must come from a named rule in src/analyze.ts, documented in DECISIONS.md.
- The README lists known limits and says it was built with Claude Code and reviewed by Andrew Goldstein.
- Andrew reviews and merges every change. Ask before adding any dependency or cloud resource that costs money.
- Small and done beats big. New ideas go in NEXT.md, not into the current task.

## Workflow
- Work on a feature branch and open a draft PR. Never push to main.
- One issue per session. Stay inside its scope.
- Type check and tests must pass before finishing (a Stop hook runs `npm run typecheck` and `npm test`).
- Setup: `npm ci`. View the page: `npm run build && npm run serve`, then open http://127.0.0.1:8080/.
- Before every push or PR, run `scripts/check.sh` (tests, secret scan, dependency scan, Semgrep, the same checks CI runs) and paste its summary block into the PR description. GitHub Actions may be unavailable, so don't rely on it. `scripts/check.sh --install-hook` runs it on every push.
