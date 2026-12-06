# Agent Blast Radius Analyzer: v0.1 spec

Describe one AI agent's MCP servers, tools, credentials and data in a JSON file. The page shows everything the agent could reach if a prompt injection fooled it, scores the risk with every point explained, flags the lethal trifecta, and suggests the fewest permission cuts that break it.

## v0.1 scope
- [x] Config format with strict checking (SCHEMA.md): unique ids, no dangling references, size limits, clear error messages.
- [x] Reach graph (SVG): agent, servers (with credential and expiry), tools, resources. Trifecta legs colored; unreached resources faded.
- [x] Risk score from named rules, each shown with its points and the items it is about.
- [x] Lethal trifecta flag: untrusted input + private data + a way to send data out, in one agent.
- [x] Cut options: one per trifecta leg, fewest permissions first, with a before and after score and graph.
- [x] Three fictional sample setups: two with a trifecta, one without.
- [x] Browser only: no network calls (CSP `connect-src 'none'`), no third-party code, files read locally.
- [x] Tests for the config checks, scoring, trifecta, cuts, layout and repo settings.
- [x] Secure template from the Identity Lab: gitleaks, OSV-Scanner gate, SHA-pinned Actions, read-only token, CODEOWNERS, Dependabot.
- [x] README with known limits, THREAT_MODEL.md, SECURITY.md.

## v0.2
- [x] The Identity Lab's researcher as samples (lab plan item 1C1): as enforced, and a labelled hypothetical without the allowlist.

## v0.3: agent chains
- [x] Several agents in one file (`agents`), each listing its servers. The v0.1 `agent` shorthand still loads.
- [x] Untrusted text followed through shared data stores: a store an exposed agent can write is untrusted input for any other agent that reads it, for chains of any length.
- [x] Trifecta checked per agent; cuts remove a leg from every agent that has all three.
- [x] Page: a per-agent legs table, chain stores marked on the graph, and a fictional two-agent chain sample.

## v0.3.1
- [x] The Identity Lab's researcher and writer in one file, from the lab's main, compared with the lab's red team findings (docs/identity-lab-run.md, DECISIONS D10).

## Out of scope
Anything not listed above. New ideas go in NEXT.md.
