# Agent Blast Radius Analyzer

If a prompt injection fooled your AI agent, what could it reach?

Describe an agent's MCP servers, tools, credentials and data in a small JSON file. The page draws everything the agent can touch, scores the risk with every point explained, flags the **lethal trifecta** (untrusted input + private data + a way to send data out, all in one agent), and shows the fewest permission cuts that break it, with a before and after view.

It runs only in your browser. Nothing you load is sent anywhere.

![Inbox assistant sample: score 75 critical before, 30 medium after removing send_email](docs/screenshot.png)

## Try it
```bash
npm ci
npm run build
npm run serve   # http://127.0.0.1:8080/
```
Pick one of the three samples, edit the JSON, or load your own file. The format is in [SCHEMA.md](SCHEMA.md).

## The samples
| Sample | Trifecta | Score | Smallest fix |
|---|---|---|---|
| Inbox assistant: reads a sales inbox, looks up the CRM, sends email | Yes | 75, critical | Remove `send_email` to any address (score drops to 30) |
| Pull request reviewer: reads PR comments, reads a private repo, posts public comments | Yes | 75, critical | Remove public commenting, or stop reading PR text |
| Docs helper: searches an internal handbook and a public site, answers the asker | No | 2, low | Nothing to cut |
| Identity Lab researcher, as enforced: the lab's Cedar policy allows only search_docs and read_doc | No | 5, low | Nothing to cut |
| Identity Lab researcher without the allowlist (hypothetical): the same agent with publish too | No | 20, low | Put the allowlist back |

The first three companies and systems are made up. The last two map the [Agent Identity Lab](https://github.com/andrewgoldsteinnj-code/agent-identity-lab)'s real policy (DECISIONS D7). The lab has no private data, so a trifecta can't form there; the allowlist's job shows up as removing the way out (UNTRUSTED_TO_EGRESS, 10 points). Scores come from running the analyzer on the samples; the tests pin these numbers.

## How it scores
Every point comes from a named rule, shown on the page next to the items it's about. Weights and the reasoning behind them are in [DECISIONS.md](DECISIONS.md) (D3). The trifecta check and the cut finder are in [src/analyze.ts](src/analyze.ts).

## Known limits
- The result is only as good as the config. It has to list what each tool *can* read and write, not what you meant it to.
- Score weights are a judgment call, not calibrated against real incidents.
- One agent per file. Chains of agents (one agent's output feeding another) aren't modelled.
- Credential scopes are shown but not scored.
- It doesn't connect to or scan any real MCP server, and doesn't read Claude Desktop or Cursor configs yet.
- Cut suggestions remove permissions; narrowing one (for example "email only our own domain") is left to you.

More ideas are in [NEXT.md](NEXT.md). Security design: [THREAT_MODEL.md](THREAT_MODEL.md), [SECURITY.md](SECURITY.md).

## Development
- `npm run typecheck`, `npm test` (Node 22.18+ test runner, no extra packages), `npm run build`.
- CI runs the tests, then the shared [appsec-pipeline](https://github.com/andrewgoldsteinnj-code/appsec-pipeline) workflow: gitleaks on full history, an OSV-Scanner gate on the lockfile, Semgrep and a CycloneDX SBOM.

Built with Claude Code, reviewed by Andrew Goldstein. MIT license.
