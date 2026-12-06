# Threat model

## What it is
A static page. It reads a JSON config the visitor pastes, picks or uploads, analyzes it in the browser and draws the result. There is no server side, no account, no storage, and no network call after the page loads.

## Assets
- The visitor's config. It may describe a real agent setup, so it could reveal internal system names.
- The visitor's browser session on whatever origin hosts the page.
- The integrity of the result: a wrong "no trifecta" could reassure someone falsely.

## Trust boundaries
1. Config text (pasted, uploaded or edited) into the parser.
2. Parsed config into the DOM (labels and descriptions are shown on the page).
3. The page's own code and its host.

## Threats and controls
| # | Threat | Control | Checked by |
|---|---|---|---|
| T1 | Script injection through labels or descriptions (stored nowhere, but a shared malicious config could run script when loaded) | All config text goes in through `textContent` or `setAttribute`; no `innerHTML`. CSP `script-src 'self'` blocks inline script even if a mistake slips in. | tests/model.test.ts (markup labels kept as text), headless browser check in PROGRESS.md |
| T2 | The config leaks off the machine | No fetch, XHR, storage or analytics. CSP `connect-src 'none'`, `form-action 'none'`, `default-src 'none'`. Files read with the File API locally. | tests/repo-hygiene.test.ts (CSP and no outside URLs) |
| T3 | Third-party code in the page (supply chain) | No runtime dependencies. The one dev package (typescript) only compiles. Lockfile committed, exact pins, OSV-Scanner gate, Dependabot. | tests/repo-hygiene.test.ts, CI dependency-scan |
| T4 | A huge or deeply nested paste hangs the tab | Size checked before parsing (200 KB), list and label limits. | tests/model.test.ts |
| T5 | Prototype pollution or id confusion (`__proto__`, ids that clash across kinds) | Ids must match a strict pattern; ids are unique across all kinds; lookups use Map and Set. | tests/model.test.ts |
| T6 | False reassurance: the tool says "low" for a dangerous agent | The page says scores are a judgment call. Findings show their basis. The result is only as good as the config: SCHEMA.md says to list real permissions, not intended use. Known limits in README. | Review |
| T7 | Tampered CI or workflows | Actions pinned to SHAs, read-only token, CODEOWNERS on .github/ and tests/. | tests/repo-hygiene.test.ts |
| T8 | Secrets committed | gitleaks on full history in CI; .gitignore covers .env, keys. | CI appsec / secret-scan |

## Not covered
- Hosting headers (frame-ancestors, HSTS) depend on the host; GitHub Pages sets its own. `frame-ancestors` can't be set from a meta tag.
- `scripts/serve.mjs` is for local viewing only and binds 127.0.0.1.
