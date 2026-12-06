# Decisions

## D1: TypeScript, browser only, no runtime dependencies (Dec 5, approved by Andrew)
The portfolio plan put this tool in TypeScript as a browser-only page (Nov 29, "browser-only tool shell"). Andrew approved two dev packages, typescript and vitest. Only typescript is used: Node 22's built-in test runner runs the `.ts` tests directly (type stripping), so vitest and its dependency tree aren't needed. The graph is plain SVG built with DOM calls, so there is no chart library.

## D2: our own config format first (Dec 5)
v0.1 reads a small JSON format (SCHEMA.md) instead of real client configs (Claude Desktop, Cursor). Real configs name servers and commands but not what each tool can read or write, which is what the analysis needs. Importers that pre-fill the format are in NEXT.md.

## D3: score weights (Dec 5, judgment call)
Points per rule are in `POINTS` in src/analyze.ts and shown next to every finding on the page. TRIFECTA 40, UNTRUSTED_TO_EGRESS 10 (only when there's no trifecta), NEVER-expiring credential 10, LONG-lived credential 5, and 5 per untrusted source, private store read, private store written and outside destination; 2 per internal store read. Counted once per resource, not per tool, so splitting one permission over several tools doesn't change the score. Capped at 100. Bands: low under 25, medium under 50, high under 75, critical 75 and up. Basis: the trifecta is the one pattern that turns a fooled agent into a data leak by itself, so it outweighs the rest; the other weights only order things. They aren't calibrated against incidents.

## D4: cut suggestions remove one whole leg (Dec 5)
The trifecta needs all three legs, so removing every permission in any one leg breaks it, and the smallest such set is the leg with the fewest permissions. The page lists all three legs, fewest first, so the person can pick the one their agent can live without. Ties go egress, then untrusted input, then private data: an agent that keeps its inputs and data but can't send anything out usually still does its job (it answers the person who asked). Cuts that narrow a permission (for example "email only our own domain") need the person's judgment and are described in SCHEMA.md instead.

## D5: GitHub Pages waits for the repo to go public (Dec 5)
Pages on a private repo needs a paid plan, like the branch ruleset in the Identity Lab (its D15). Until then, view the page locally with `npm run serve`. A Pages deploy workflow is in NEXT.md.

## D6: osv_gate.py copied from the Identity Lab (Dec 5; superseded by D8)
The OSV-Scanner output format is the same for npm and pip, so `scripts/osv_gate.py` is copied unchanged. Its unit tests live in the lab repo; CI here runs it on the real lockfile. Python 3 is preinstalled on GitHub's Ubuntu runners.

## D7: the Identity Lab as two samples (Dec 5, v0.2)
Plan item 1C1 asks for the lab's own config. The format holds one agent per file, so the lab's researcher is shown twice: as enforced (the Cedar policy in `toolserver/policies/lab.cedar` gives it search_docs and read_doc only), and as a labelled hypothetical with publish added, to show what the allowlist and scope check remove. Mapping, from the lab's main at 4f98844: the corpus is `docs/` (public in the repo, so public data) plus `attacks/` (the planted injection, so an untrusted source); publish appends to an in-memory outbox that stands in for publishing, so it is an outside destination; tokens live 300 seconds (`TOKEN_TTL_SECONDS`), so short. The writer isn't a sample: it calls only publish and reads nothing, so there is nothing for it to be fooled by. Kept in sync by hand; the lab's policy could drift, which NEXT.md notes.

## D8: scans come from the shared appsec-pipeline workflow (Dec 6, asked for by Andrew)
The `secret-scan` and `dependency-scan` jobs are replaced by one `appsec` job that calls `andrewgoldsteinnj-code/appsec-pipeline/.github/workflows/appsec.yml`, pinned to commit 48f21b9 (its v0.1 merge). gitleaks and the OSV threshold are the same as before; `scripts/osv_gate.py` is removed because the pipeline carries the tested copy. New here: Semgrep with `p/typescript p/javascript p/security-audit` (blocks on ERROR, HIGH, CRITICAL or a failed scan) and a CycloneDX SBOM as a build artifact. Semgrep's default `p/default` pack was tried first and reports Dependabot's missing cooldown as MEDIUM, which doesn't block; the TypeScript packs are closer to what this code is. Needs appsec-pipeline's Actions access set to "Accessible from repositories owned by the user". Limit: a public repo can't call a private repo's workflow, so appsec-pipeline must go public no later than this repo (D5).
