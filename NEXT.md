# Next: ideas, not scheduled

None of these are in v0.1 scope unless Andrew moves them in.

- **Check the lab samples against the lab's Cedar policy automatically**, so they can't drift (D7). Today they are kept in sync by hand.
- **GitHub Pages deploy workflow** when the repo goes public (D5), with `pages: write` scoped to that one job.
- **Importers** that pre-fill the format from a Claude Desktop or Cursor MCP config (server names and commands), leaving reads and writes for the person to fill in.
- **Score credential scopes**: flag broad scopes (for example a token with `repo` used only to read one repo).
- **Narrowing suggestions**, not only removals: "limit send_email to your own domain" turns an external resource into an internal one.
- **Several agents in one file**, and the paths between them (one agent's output is another's untrusted input).
- **Export** the graph as SVG or PNG for a write-up.
- **Type-check the tests**: needs `@types/node` as a dev package (Andrew's OK first). Today Node strips the tests' types without checking them; `src/` is fully checked.
- **Main branch ruleset** when the repo goes public, as in the Identity Lab.
