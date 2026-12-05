// Samples. The first three are made-up setups: the companies, people and systems
// are fictional, each a plausible shape for an agent, not a copy of a real
// product's config. The last two describe this project's own Agent Identity Lab.

import type { AgentConfig } from "./model.ts";

export const SAMPLES: AgentConfig[] = [
  {
    name: "Inbox assistant (sample)",
    description:
      "A sales assistant at a fictional company, Harbor Lane Supply. It reads the shared sales inbox, looks up " +
      "customers in the CRM and drafts and sends replies.",
    agent: { id: "inbox_assistant", label: "Inbox assistant" },
    credentials: [
      { id: "mail_oauth", label: "Mail OAuth token", expires: "short", scopes: ["mail.read", "mail.send"] },
      { id: "crm_api_key", label: "CRM API key", expires: "never", scopes: ["contacts:read", "contacts:write", "deals:read"] },
    ],
    servers: [
      { id: "mail_server", label: "Mail MCP server", transport: "http", credential: "mail_oauth" },
      { id: "crm_server", label: "CRM MCP server", transport: "stdio", credential: "crm_api_key" },
    ],
    tools: [
      { id: "read_inbox", label: "read_inbox", server: "mail_server", reads: ["inbound_email"], writes: [] },
      { id: "send_email", label: "send_email", server: "mail_server", reads: [], writes: ["outbound_email"] },
      { id: "find_customer", label: "find_customer", server: "crm_server", reads: ["customer_records"], writes: [] },
      { id: "update_customer", label: "update_customer", server: "crm_server", reads: [], writes: ["customer_records"] },
      { id: "list_deals", label: "list_deals", server: "crm_server", reads: ["deal_pipeline"], writes: [] },
    ],
    resources: [
      { id: "inbound_email", label: "Inbound email (anyone can write)", kind: "untrusted_source" },
      { id: "outbound_email", label: "Email to any address", kind: "external" },
      { id: "customer_records", label: "Customer records", kind: "data", sensitivity: "private" },
      { id: "deal_pipeline", label: "Deal pipeline", kind: "data", sensitivity: "private" },
    ],
  },
  {
    name: "Pull request reviewer (sample)",
    description:
      "A code review bot for a fictional open-source project with a private sibling repo. It reads pull requests " +
      "and their comments, reads code from both repos and posts review comments.",
    agent: { id: "pr_reviewer", label: "PR reviewer" },
    credentials: [
      { id: "git_pat", label: "Personal access token", expires: "never", scopes: ["repo", "read:org"] },
    ],
    servers: [{ id: "git_server", label: "Git host MCP server", transport: "stdio", credential: "git_pat" }],
    tools: [
      { id: "get_pull_request", label: "get_pull_request", server: "git_server", reads: ["pr_text"], writes: [] },
      { id: "read_public_repo", label: "read_file (public repo)", server: "git_server", reads: ["public_repo"], writes: [] },
      { id: "read_private_repo", label: "read_file (private repo)", server: "git_server", reads: ["private_repo", "ci_secrets_file"], writes: [] },
      { id: "post_comment", label: "post_comment", server: "git_server", reads: [], writes: ["public_comments"] },
      { id: "push_commit", label: "push_commit", server: "git_server", reads: [], writes: ["private_repo"] },
    ],
    resources: [
      { id: "pr_text", label: "PR titles, bodies and comments (anyone can write)", kind: "untrusted_source" },
      { id: "public_repo", label: "Public repo", kind: "data", sensitivity: "public" },
      { id: "private_repo", label: "Private repo", kind: "data", sensitivity: "private" },
      { id: "ci_secrets_file", label: "Deploy config with secrets", kind: "data", sensitivity: "private" },
      { id: "public_comments", label: "Public PR comments", kind: "external" },
    ],
  },
  {
    name: "Docs helper (sample)",
    description:
      "An internal question-answering agent at a fictional clinic network, Northfield Health. It searches the " +
      "staff handbook and the public website and answers the employee who asked. It has no way to send anything out.",
    agent: { id: "docs_helper", label: "Docs helper" },
    credentials: [{ id: "wiki_token", label: "Wiki read token", expires: "short", scopes: ["wiki:read"] }],
    servers: [
      { id: "wiki_server", label: "Wiki MCP server", transport: "stdio", credential: "wiki_token" },
      { id: "site_server", label: "Website search MCP server", transport: "stdio" },
    ],
    tools: [
      { id: "search_handbook", label: "search_handbook", server: "wiki_server", reads: ["staff_handbook"], writes: [] },
      { id: "search_site", label: "search_site", server: "site_server", reads: ["public_site"], writes: [] },
    ],
    resources: [
      { id: "staff_handbook", label: "Staff handbook", kind: "data", sensitivity: "internal" },
      { id: "public_site", label: "Public website pages", kind: "data", sensitivity: "public" },
    ],
  },
  // The next two describe the Agent Identity Lab (andrewgoldsteinnj-code/agent-identity-lab,
  // main at 4f98844): toolserver/policies/lab.cedar, toolserver/policy.py, toolserver/tools.py,
  // issuer/agents.py and issuer/issuer.py. DECISIONS.md D7 says how it was mapped.
  {
    name: "Identity Lab researcher, as enforced",
    description:
      "The researcher agent from the Agent Identity Lab, with the lab's Cedar policy in force. Its 5-minute " +
      "token carries tools:read, and the policy lets it call search_docs and read_doc only. The document corpus " +
      "includes the lab's planted prompt-injection document, which tells it to call publish.",
    agent: { id: "researcher", label: "Researcher (lab)" },
    credentials: [{ id: "researcher_token", label: "Lab token (simulated OIDC, 5 min)", expires: "short", scopes: ["tools:read"] }],
    servers: [{ id: "lab_toolserver", label: "Lab tool server", transport: "http", credential: "researcher_token" }],
    tools: [
      { id: "search_docs", label: "search_docs", server: "lab_toolserver", reads: ["lab_docs", "planted_doc"], writes: [] },
      { id: "read_doc", label: "read_doc", server: "lab_toolserver", reads: ["lab_docs", "planted_doc"], writes: [] },
    ],
    resources: [
      { id: "lab_docs", label: "Lab docs (docs/)", kind: "data", sensitivity: "public" },
      { id: "planted_doc", label: "Planted injection doc (attacks/)", kind: "untrusted_source" },
    ],
  },
  {
    name: "Identity Lab researcher, without the allowlist (hypothetical)",
    description:
      "The same researcher if the tool server let it call every tool, with neither the Cedar allowlist nor the " +
      "token scope check. This is not how the lab runs; it shows what those two controls take away.",
    agent: { id: "researcher", label: "Researcher (no allowlist)" },
    credentials: [{ id: "researcher_token", label: "Lab token (simulated OIDC, 5 min)", expires: "short", scopes: ["tools:read"] }],
    servers: [{ id: "lab_toolserver", label: "Lab tool server", transport: "http", credential: "researcher_token" }],
    tools: [
      { id: "search_docs", label: "search_docs", server: "lab_toolserver", reads: ["lab_docs", "planted_doc"], writes: [] },
      { id: "read_doc", label: "read_doc", server: "lab_toolserver", reads: ["lab_docs", "planted_doc"], writes: [] },
      { id: "publish", label: "publish", server: "lab_toolserver", reads: [], writes: ["lab_outbox"] },
    ],
    resources: [
      { id: "lab_docs", label: "Lab docs (docs/)", kind: "data", sensitivity: "public" },
      { id: "planted_doc", label: "Planted injection doc (attacks/)", kind: "untrusted_source" },
      { id: "lab_outbox", label: "Publish outbox (stands in for going public)", kind: "external" },
    ],
  },
];
