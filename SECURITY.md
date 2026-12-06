# Security

## Reporting a problem
Please don't open a public issue for a vulnerability. Once the repo is public, use GitHub's "Report a vulnerability" button on the Security tab, which opens a private advisory.

## What CI blocks (same threshold as the Identity Lab)
| Finding | What happens |
|---|---|
| A secret in any commit (gitleaks, full history) | Blocks the merge |
| A Semgrep finding rated ERROR, HIGH or CRITICAL, or a Semgrep scan that fails | Blocks the merge (D8) |
| A dependency finding rated high or critical that has a fixed release (OSV-Scanner) | Blocks the merge |
| A dependency finding with no known severity that has a fixed release | Blocks the merge (fail closed) |
| A medium or low finding, or any finding with no fix yet | Doesn't block. It goes in the list below and gets a GitHub issue. |

## Known issues
- None recorded. OSV-Scanner found nothing in `package-lock.json` and Semgrep (`p/typescript`, `p/javascript`, `p/security-audit`) found nothing in a local run of the shared pipeline on 2026-12-06.

Design limits (not scanner findings) are in README.md and THREAT_MODEL.md.

## Adding a dependency
Ask Andrew first (CLAUDE.md). Then, for each new package:
1. It exists on npm under this exact name (no typosquat) and links to its source repo.
2. It is maintained: a release or commit in the last 12 months.
3. Its license is OSI-approved and fine for an MIT repo.
4. It is pinned to an exact version and package-lock.json is committed.
5. The OSV-Scanner job (`appsec / dependency-scan`) passes.

## Repo settings
- Actions are pinned to full commit SHAs, and every workflow's token is read-only. tests/repo-hygiene.test.ts checks both.
- Dependabot opens update PRs for npm and Actions.
- CODEOWNERS covers .github/, tests/ and THREAT_MODEL.md.
