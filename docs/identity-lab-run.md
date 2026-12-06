# Blast Radius on the Agent Identity Lab

Run on Dec 6, 2026, against agent-identity-lab main at 1c59cfb. The input is the sample "Identity Lab, researcher and writer together" in `src/samples.ts`; how it was mapped is in DECISIONS.md D10. The lab's red team report is `reports/red-team-report.md` in the lab repo.

## Result

Score 27, medium. No lethal trifecta.

| Points | Rule | About |
|---|---|---|
| +10 | UNTRUSTED_TO_EGRESS | take_handoff, publish (the writer) |
| +5 | UNTRUSTED_INPUT | planted_doc |
| +5 | CHAINED_INPUT | handoff |
| +2 | INTERNAL_READ | handoff |
| +5 | EGRESS | lab_outbox |

| Agent | Untrusted input | Private data | Way out | Trifecta |
|---|---|---|---|---|
| Researcher | yes (search_docs, read_doc read the planted doc) | no | no | no |
| Writer | yes, passed on through the handoff | no | yes (publish) | no |

## Against the red team findings

| Red team finding | What Blast Radius says | Match? |
|---|---|---|
| RT-01: injected document text reaches the writer, who may publish it (Medium; fixed, with a residual) | UNTRUSTED_TO_EGRESS on the writer, through the handoff store (CHAINED_INPUT). This is the path RT-01 found. | Yes for the path as found. It can't credit the fix: see gap 1. |
| RT-02: anyone who can reach the issuer gets any agent's token (accepted in the lab) | Nothing. Both tokens show as short-lived, which reads as low risk. | No: see gap 3. |
| F1 to F3: audit log and request-handling bugs (Low, fixed) | Nothing. | Not expected: these are code bugs, not permissions. |
| The allowlist stops the researcher's injected publish (the demo's main result) | The researcher has no way out, so no trifecta and no UNTRUSTED_TO_EGRESS for it. The hypothetical sample without the allowlist (20) shows what the allowlist removes. | Yes. |
| No private data in the lab, so no trifecta | No trifecta. | Yes. |

The medium band and RT-01's Medium severity agree, but that is partly luck: the two scales are defined differently (score bands in D3, the red team's severity by what an attacker can do), so treat it as a coincidence, not a check.

## What the analyzer can't express (gaps)

1. **Filtered handoffs.** RT-01's fix (lab D22, D23) passes only ids matching `[a-z0-9][a-z0-9_-]{0,63}`, drawn from an operator-chosen corpus. The format can only say a store is written by an exposed agent, not that the write is reduced to ids. So the score is the same before and after the fix. Idea in NEXT.md: let a store say it only carries values from a fixed set.
2. **Per-agent allowlists on one server.** The lab has one tool server with a Cedar allowlist per agent. The format gives every agent all of a server's tools, so the sample lists the server once per agent.
3. **How credentials are issued.** RT-02 is about who can get a token, not what a token can do. Credentials here have only an expiry and scopes, and scopes aren't scored.
4. **Handoffs that aren't tools.** The researcher-to-writer handoff is demo code. It is modelled as two pseudo-tools, labelled as such.
5. **Drift.** The sample is copied from the lab by hand. A test pins the tools to the policy as copied, not to the lab repo.

## Limits

The red team and this run were both done by Claude Code and reviewed by Andrew Goldstein. The analyzer's result is only as good as the mapping in D10.
