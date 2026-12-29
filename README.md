# Agent Blast Radius Analyzer

If a prompt injection fooled your AI agent, what could it reach?

Describe an agent's MCP servers, tools, credentials and data in a small JSON file, or several agents that hand work to each other. The page draws everything the agent can touch, scores the risk with every point explained, flags the **lethal trifecta** (untrusted input + private data + a way to send data out, all in one agent, including untrusted text passed on by another agent), and shows the fewest permission cuts that break it, with a before and after view.

It runs only in your browser. Nothing you load is sent anywhere.

![Inbox assistant sample: score 75 critical before, 30 medium after removing send_email](docs/screenshot.png)

## Recorded demo
A video with a synthetic voice and closed captions, plus a click-through of the same steps, as plain static files: [demo/README.md](demo/README.md).

## Try it
```bash
npm ci
npm run build
npm run serve   # http://127.0.0.1:8080/
```
Pick a sample, edit the JSON, or load your own file. A link ending `#sample=6` opens that sample (1 is the first), so a write-up can point at one setup. The format is in [SCHEMA.md](SCHEMA.md).

## The samples
| Sample | Trifecta | Score | Smallest fix |
|---|---|---|---|
| Inbox assistant: reads a sales inbox, looks up the CRM, sends email | Yes | 75, critical | Remove `send_email` to any address (score drops to 30) |
| Pull request reviewer: reads PR comments, reads a private repo, posts public comments | Yes | 75, critical | Remove public commenting, or stop reading PR text |
| Docs helper: searches an internal handbook and a public site, answers the asker | No | 2, low | Nothing to cut |
| Identity Lab researcher, as enforced: the lab's Cedar policy allows only search_docs and read_doc | No | 5, low | Nothing to cut |
| Identity Lab researcher without the allowlist (hypothetical): the same agent with publish too | No | 20, low | Put the allowlist back |
| Identity Lab, researcher and writer together: the lab as it runs on main, with the doc-id handoff between them | No | 27, medium | Nothing to cut; flags red team finding RT-01's path ([run notes](docs/identity-lab-run.md)) |
| Support triage and refunds, two agents: a triage bot files contact-form messages as tickets, a refunds agent reads tickets, payment details and emails customers | Yes, in the refunds agent, through the ticket queue | 72, high | Remove `email_customer` to any address (score drops to 27) |

The first three and the two-agent chain are made up. The three lab samples map the [Agent Identity Lab](https://github.com/andrewgoldsteinnj-code/agent-identity-lab)'s real policy (DECISIONS D7, D10). The lab has no private data, so a trifecta can't form there; the allowlist's job shows up as removing the way out (UNTRUSTED_TO_EGRESS, 10 points). Scores come from running the analyzer on the samples; the tests pin these numbers.

## Agent chains
List several agents in one file and say which servers each connects to. If an agent that reads untrusted input can write a store another agent reads, that store carries the planted text along, and the second agent counts as reading untrusted input. In the chain sample neither agent has a trifecta on its own; together they do. Rules in DECISIONS.md (D9).

![Two-agent chain sample: the ticket queue passes contact-form text to the refunds agent, score 72 high](docs/chain-screenshot.png)

## How it scores
Every point comes from a named rule, shown on the page next to the items it's about. Weights and the reasoning behind them are in [DECISIONS.md](DECISIONS.md) (D3). The trifecta check and the cut finder are in [src/analyze.ts](src/analyze.ts).

## Check locally before you push

Run the checks on your own machine before pushing. `scripts/check.sh` runs the tests, a gitleaks history scan, OSV-Scanner and Semgrep with the same pins and blocking rules as the shared pipeline ([appsec-pipeline](https://github.com/andrewgoldsteinnj-code/appsec-pipeline)), and prints a PASS or FAIL line per stage. Paste that summary into the PR description.

```
npm ci --ignore-scripts
scripts/check.sh                 # all stages
scripts/check.sh --install-hook  # run it on every git push (skip once with git push --no-verify)
```

It needs bash, git, curl, python3 and Docker (Semgrep runs in its pinned image). A missing Docker is a FAIL, and `--skip sast` is shown as SKIPPED. Settings are in `.appsec-check.env`. The CI workflow is unchanged. The script is a copy from appsec-pipeline and can fall behind its pins.

## Known limits
- The result is only as good as the config. It has to list what each tool *can* read and write, not what you meant it to.
- Score weights are a judgment call, not calibrated against real incidents.
- Chains follow untrusted text through shared stores, not private data: one agent copying secrets into a store another can send from isn't flagged yet.
- The score is one number for the whole file, not one per agent.
- Credential scopes are shown but not scored.
- It doesn't connect to or scan any real MCP server. The importer reads a Claude Desktop, Cursor or VS Code config for server names only, so you still fill in what each server's tools can read and write (the client config doesn't say).
- Cut suggestions remove permissions; narrowing one (for example "email only our own domain") is left to you.
- The phone layout (stacked findings, a graph that scrolls sideways) was checked in headless Chromium at several widths, not on real phones.

More ideas are in [NEXT.md](NEXT.md). Security design: [THREAT_MODEL.md](THREAT_MODEL.md), [SECURITY.md](SECURITY.md).

## Development
- `npm run typecheck`, `npm test` (Node 22.18+ test runner, no extra packages), `npm run build`.
- CI runs the tests, then the shared [appsec-pipeline](https://github.com/andrewgoldsteinnj-code/appsec-pipeline) workflow: gitleaks on full history, an OSV-Scanner gate on the lockfile, Semgrep and a CycloneDX SBOM.

Built with Claude Code, reviewed by Andrew Goldstein. MIT license.
