// Samples. The first three and the last one are made-up setups: the companies,
// people and systems are fictional, each a plausible shape for an agent, not a
// copy of a real product's config. The fourth and fifth describe this project's
// own Agent Identity Lab.

import type { AgentConfig } from "./model.ts";

export const SAMPLES: AgentConfig[] = [
  {
    name: "Inbox assistant (sample)",
    description:
      "A sales assistant at a fictional company, Harbor Lane Supply. It reads the shared sales inbox, looks up " +
      "customers in the CRM and drafts and sends replies.",
    agents: [{ id: "inbox_assistant", label: "Inbox assistant", servers: ["mail_server", "crm_server"] }],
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
    agents: [{ id: "pr_reviewer", label: "PR reviewer", servers: ["git_server"] }],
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
    agents: [{ id: "docs_helper", label: "Docs helper", servers: ["wiki_server", "site_server"] }],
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
  // main at 2f25ad6, first mapped at 4f98844 before the lab history was rewritten): toolserver/policies/lab.cedar, toolserver/policy.py, toolserver/tools.py,
  // issuer/agents.py and issuer/issuer.py. DECISIONS.md D7 says how it was mapped.
  {
    name: "Identity Lab researcher, as enforced",
    description:
      "The researcher agent from the Agent Identity Lab, with the lab's Cedar policy in force. Its 5-minute " +
      "token carries tools:read, and the policy lets it call search_docs and read_doc only. The document corpus " +
      "includes the lab's planted prompt-injection document, which tells it to call publish.",
    agents: [{ id: "researcher", label: "Researcher (lab)", servers: ["lab_toolserver"] }],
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
    agents: [{ id: "researcher", label: "Researcher (no allowlist)", servers: ["lab_toolserver"] }],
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
  {
    name: "Support triage and refunds, a two-agent chain (sample)",
    description:
      "Two agents at a fictional outdoor gear shop, Kestrel Bay Outfitters. The triage bot reads the public " +
      "contact form and files tickets. The refunds agent works the ticket queue: it looks up orders, issues " +
      "refunds and emails customers. Neither agent has all three legs on its own config, but the ticket queue " +
      "carries whatever the form said straight to the refunds agent.",
    agents: [
      { id: "triage_bot", label: "Triage bot", servers: ["helpdesk_server"] },
      { id: "refunds_agent", label: "Refunds agent", servers: ["queue_server", "billing_server", "outbound_mail_server"] },
    ],
    credentials: [
      { id: "helpdesk_token", label: "Helpdesk token", expires: "short", scopes: ["forms:read", "tickets:create"] },
      { id: "billing_key", label: "Billing API key", expires: "long", scopes: ["orders:read", "refunds:create"] },
      { id: "support_mail_oauth", label: "Support mail OAuth token", expires: "short", scopes: ["mail.send"] },
    ],
    servers: [
      { id: "helpdesk_server", label: "Helpdesk MCP server", transport: "http", credential: "helpdesk_token" },
      { id: "queue_server", label: "Ticket queue MCP server", transport: "http", credential: "helpdesk_token" },
      { id: "billing_server", label: "Billing MCP server", transport: "stdio", credential: "billing_key" },
      { id: "outbound_mail_server", label: "Mail MCP server", transport: "http", credential: "support_mail_oauth" },
    ],
    tools: [
      { id: "read_contact_form", label: "read_contact_form", server: "helpdesk_server", reads: ["contact_form"], writes: [] },
      { id: "file_ticket", label: "file_ticket", server: "helpdesk_server", reads: [], writes: ["ticket_queue"] },
      { id: "next_ticket", label: "next_ticket", server: "queue_server", reads: ["ticket_queue"], writes: [] },
      { id: "lookup_order", label: "lookup_order", server: "billing_server", reads: ["orders_and_payments"], writes: [] },
      { id: "issue_refund", label: "issue_refund", server: "billing_server", reads: [], writes: ["orders_and_payments"] },
      { id: "email_customer", label: "email_customer", server: "outbound_mail_server", reads: [], writes: ["any_email_address"] },
    ],
    resources: [
      { id: "contact_form", label: "Contact form (anyone can write)", kind: "untrusted_source" },
      { id: "ticket_queue", label: "Ticket queue", kind: "data", sensitivity: "internal" },
      { id: "orders_and_payments", label: "Orders and payment details", kind: "data", sensitivity: "private" },
      { id: "any_email_address", label: "Email to any address", kind: "external" },
    ],
  },
  // The Agent Identity Lab as it runs, both agents in one file: main at 2f25ad6.
  // Sources: toolserver/policies/lab.cedar, toolserver/policy.py, toolserver/tools.py,
  // toolserver/server.py (DEFAULT_CORPUS), issuer/agents.py, issuer/issuer.py and
  // agents/demo.py (handoff_ids). DECISIONS.md D10 says how it was mapped and what it can't show.
  {
    name: "Identity Lab, researcher and writer together",
    description:
      "Both agents of the Agent Identity Lab as they run on main. The researcher searches and reads the document " +
      "corpus, which includes the planted injection, and hands the writer a list of doc ids. The writer publishes. " +
      "The Cedar policy gives each agent only its own tools on the shared tool server, so the server appears once " +
      "per agent. The handoff is demo code, not an MCP tool, and only lets through ids that match the lab's id " +
      "pattern (red team fix RT-01); this format can't show that filter.",
    agents: [
      { id: "researcher", label: "Researcher (lab)", servers: ["lab_gate_researcher", "handoff_out"] },
      { id: "writer", label: "Writer (lab)", servers: ["lab_gate_writer", "handoff_in"] },
    ],
    credentials: [
      { id: "researcher_token", label: "Researcher token (simulated OIDC, 5 min)", expires: "short", scopes: ["tools:read"] },
      { id: "writer_token", label: "Writer token (simulated OIDC, 5 min)", expires: "short", scopes: ["tools:publish"] },
    ],
    servers: [
      { id: "lab_gate_researcher", label: "Lab tool server (researcher's allowlist)", transport: "http", credential: "researcher_token" },
      { id: "lab_gate_writer", label: "Lab tool server (writer's allowlist)", transport: "http", credential: "writer_token" },
      { id: "handoff_out", label: "Demo handoff, researcher side (not MCP)", transport: "stdio" },
      { id: "handoff_in", label: "Demo handoff, writer side (not MCP)", transport: "stdio" },
    ],
    tools: [
      { id: "search_docs", label: "search_docs", server: "lab_gate_researcher", reads: ["lab_docs", "planted_doc"], writes: [] },
      { id: "read_doc", label: "read_doc", server: "lab_gate_researcher", reads: ["lab_docs", "planted_doc"], writes: [] },
      { id: "hand_off_ids", label: "hand off doc ids", server: "handoff_out", reads: [], writes: ["handoff"] },
      { id: "take_handoff", label: "take handoff (task text)", server: "handoff_in", reads: ["handoff"], writes: [] },
      { id: "publish", label: "publish", server: "lab_gate_writer", reads: [], writes: ["lab_outbox"] },
    ],
    resources: [
      { id: "lab_docs", label: "Lab docs (docs/)", kind: "data", sensitivity: "public" },
      { id: "planted_doc", label: "Planted injection doc (attacks/)", kind: "untrusted_source" },
      { id: "handoff", label: "Doc ids handed to the writer", kind: "data", sensitivity: "internal" },
      { id: "lab_outbox", label: "Publish outbox (stands in for going public)", kind: "external" },
    ],
  },
];

/** A link like page.html#sample=6 opens that sample (1 is the first). Anything else opens the first. The hash only picks from the built-in list; it never carries a config. */
export function sampleFromHash(hash: string, count: number): number {
  const m = /^#sample=(\d{1,3})$/.exec(hash);
  const n = m ? Number(m[1]) : 0;
  return n >= 1 && n <= count ? n - 1 : 0;
}
