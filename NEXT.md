# Next: ideas, not scheduled

None of these are in v0.1 scope unless Andrew moves them in.

- **Check the lab samples against the lab's Cedar policy automatically**, so they can't drift (D7). Today they are kept in sync by hand.
- **GitHub Pages deploy workflow** when the repo goes public (D5), with `pages: write` scoped to that one job.
- **Importers** that pre-fill the format from a Claude Desktop or Cursor MCP config (server names and commands), leaving reads and writes for the person to fill in.
- **Score credential scopes**: flag broad scopes (for example a token with `repo` used only to read one repo).
- **Narrowing suggestions**, not only removals: "limit send_email to your own domain" turns an external resource into an internal one.
- **Follow private data through chains**, not only untrusted text: one agent copies private data into a store that another agent, with a way out, can read (D9).
- **Upstream cuts for chains**: offer "stop the first agent writing the shared store" as a cut, next to the per-leg options (D9).
- **Export** the graph as SVG or PNG for a write-up.
- **Type-check the tests**: needs `@types/node` as a dev package (Andrew's OK first). Today Node strips the tests' types without checking them; `src/` is fully checked.
- **Main branch ruleset** when the repo goes public, as in the Identity Lab.
- **Filtered stores**: let a store say it only carries values from a fixed set (the lab's doc-id handoff), so a fix like the lab's RT-01 lowers the score (D10, docs/identity-lab-run.md).
- **Per-agent allowlists on a shared server**, instead of listing the server once per agent (D10).
- **Credential issuance**: say whether getting a credential needs client authentication, so a finding like the lab's RT-02 shows (D10).
