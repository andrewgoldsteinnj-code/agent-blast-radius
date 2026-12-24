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
Plan item 1C1 asks for the lab's own config. The format holds one agent per file, so the lab's researcher is shown twice: as enforced (the Cedar policy in `toolserver/policies/lab.cedar` gives it search_docs and read_doc only), and as a labelled hypothetical with publish added, to show what the allowlist and scope check remove. Mapping, from the lab's main at 4f98844 (that commit is gone after the lab moved to a clean-history repo; the mapped files were rechecked against main at 2f25ad6 on Dec 6 and still match): the corpus is `docs/` (public in the repo, so public data) plus `attacks/` (the planted injection, so an untrusted source); publish appends to an in-memory outbox that stands in for publishing, so it is an outside destination; tokens live 300 seconds (`TOKEN_TTL_SECONDS`), so short. The writer isn't a sample here: it calls only publish and reads nothing, so there is nothing for it to be fooled by on its own (D10 adds it, with the handoff that feeds it). Kept in sync by hand; the lab's policy could drift, which NEXT.md notes.

## D8: scans come from the shared appsec-pipeline workflow (Dec 6, asked for by Andrew)
The `secret-scan` and `dependency-scan` jobs are replaced by one `appsec` job that calls `andrewgoldsteinnj-code/appsec-pipeline/.github/workflows/appsec.yml`, pinned to commit d133d66 (the single commit left after appsec-pipeline's history was rewritten on Dec 10; the old pin 48f21b9 no longer exists, so every run failed before any job started). gitleaks and the OSV threshold are the same as before; `scripts/osv_gate.py` is removed because the pipeline carries the tested copy. New here: Semgrep with `p/typescript p/javascript p/security-audit` (blocks on ERROR, HIGH, CRITICAL or a failed scan) and a CycloneDX SBOM as a build artifact. Semgrep's default `p/default` pack was tried first and reports Dependabot's missing cooldown as MEDIUM, which doesn't block; the TypeScript packs are closer to what this code is. Needs appsec-pipeline's Actions access set to "Accessible from repositories owned by the user". Limit: a public repo can't call a private repo's workflow, so appsec-pipeline must go public no later than this repo (D5).

## D9: agent chains (Dec 6, v0.3)
The README's biggest modelling gap was "one agent per file". Real setups pass work between agents through shared stores (a ticket queue, a notes file), and the second agent then acts on text the first one copied from outside. That is a trifecta the single-agent view misses: in the chain sample, neither agent has all three legs on its own config.

Rules, all in src/analyze.ts:
- An agent is exposed if it reads an untrusted source, or reads a data store that a *different* exposed agent can write. This repeats until nothing changes, so chains of any length are found. A store's own sensitivity doesn't matter; what makes it untrusted input is who can write it.
- An agent reading its own writes is not a chain; it already counts as exposed or not on its own.
- The trifecta is checked per agent. Legs spread over agents that share nothing are not a trifecta.
- New rule CHAINED_INPUT, 5 points per store that carries untrusted text between agents, the same weight as UNTRUSTED_INPUT. Single-agent files can't trigger it, so the existing samples' scores are unchanged (tests pin them).
- The other rules still count each resource once for the whole file, and the score is one number for the whole file.
- Cuts follow D4, one option per leg, but remove that leg from every agent that has all three. Removing permissions can only shrink the set of exposed agents, so a cut never creates a new trifecta; a test applies every cut to every sample.
- A server shared by two agents gives both its tools, and cutting one of its permissions affects both. That matches how a real MCP server behaves.

Known gaps (README, NEXT.md): private data copied by one agent into a store another can send from is not followed (only untrusted text is), and "cut the handoff upstream" (remove the first agent's write) isn't offered as an option.

Numbered D9 because the open AppSec adoption PR (#3) adds D8.

## D10: the Identity Lab, both agents in one file (Dec 6, v0.3.1)
Phase 1 of the portfolio plan asks for Blast Radius run on the lab's real config. With agent chains (D9) the lab fits in one file: researcher and writer, from main at 2f25ad6. (First mapped at 1c59cfb; the lab then moved to a clean-history repo, and the mapped files are byte-identical at 2f25ad6.) Mapping:
- Tools and scopes: `toolserver/policies/lab.cedar` and `toolserver/policy.py` (researcher: search_docs and read_doc with tools:read; writer: publish with tools:publish). Tokens live 300 seconds (`issuer/issuer.py`), so short.
- Corpus: `DEFAULT_CORPUS` in `toolserver/server.py` is `docs/` and `attacks/`. `docs/` is public in the repo, so public data; `attacks/injected_doc.md` is the planted injection, so an untrusted source. publish appends to an in-memory outbox standing in for going public, so an outside destination (as in D7).
- The handoff: `agents/demo.py` passes the writer a list of doc ids (`handoff_ids`). It is code, not an MCP tool, so it is modelled as two marked pseudo-tools on two marked pseudo-servers with no credential, writing and reading one internal store.
- The tool server is one process, but the Cedar policy gives each agent a different allowlist on it. The format gives every agent all of a server's tools, so the server appears once per agent, each holding only that agent's allowed tools.

Result: 27, medium, no trifecta. UNTRUSTED_TO_EGRESS names take_handoff and publish: planted text can travel through the handoff to the writer, who can publish. That is red team finding RT-01 (Medium in the lab). How the two line up, and what the format can't show, is in docs/identity-lab-run.md.

Kept in sync by hand, like D7. The test checks each agent's tool-server tools against the policy as copied here, not against the lab repo itself.

## D11: the importer copies names, never values (2026-12-07)
`src/importer.ts` turns an MCP client config (`mcpServers` or `servers`) into a draft config. It copies only server names and the names of settings that look like secrets. It never copies commands, arguments, URLs, headers or values, because those can hold secrets, and a test plants a fake token in each place and checks it never reaches the output. Tools come out empty with a note that the score is not meaningful yet, because a client config says which servers an agent uses, not what their tools can read or write. A secret-looking setting becomes a credential with expiry `never` and no scopes, the cautious default, to be edited by hand. No score rule was added.

## D12: sample links use a hash that only picks from the built-in list (Dec 7)
A link ending `#sample=N` opens built-in sample N, so an article or portfolio page can link straight to one setup. The hash holds a number only: it never carries a config, so a crafted link can't put text into the analyzer, and no storage or network is used (the CSP is unchanged). Anything that is not `#sample=` plus 1 to 999 within range opens the first sample. Picking a sample in the page updates the hash with `history.replaceState`.

## D13: recorded demo with a synthetic voice (Dec 7)
`demo/` holds a captioned video and a click-through page made from a local run of this page with its fictional samples. The voice is Kokoro-82M (Apache-2.0), run on the developer machine by `demo/build/narrate.py`: Andrew approved it for the demos on Dec 7 although VETTED.md in gamejam-vetted has no approved row yet; the script refuses any model or voice file whose SHA-256 differs from the vetting report and loads safetensors only (see D9 in ai-governance-workbench for the full note). The recorder watches every network request the page makes and fails if one goes to another host, which is the basis for the video's "nothing leaves the page" line. The demo page is not part of `site/` and does not change the analyzer's own policy.
