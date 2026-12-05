# Config format

One JSON object describes one agent. All ids are lowercase letters, digits, `_` or `-`, start with a letter, are at most 48 characters, and are unique across the whole file. Labels are at most 120 characters. Lists hold at most 200 entries. Files over 200,000 bytes are refused. Unknown keys are ignored.

```json
{
  "name": "Inbox assistant (sample)",
  "description": "What the agent is for.",
  "agent": { "id": "inbox_assistant", "label": "Inbox assistant" },
  "credentials": [
    { "id": "crm_api_key", "label": "CRM API key", "expires": "never", "scopes": ["contacts:read"] }
  ],
  "servers": [
    { "id": "crm_server", "label": "CRM MCP server", "transport": "stdio", "credential": "crm_api_key" }
  ],
  "tools": [
    { "id": "find_customer", "label": "find_customer", "server": "crm_server", "reads": ["customer_records"], "writes": [] }
  ],
  "resources": [
    { "id": "customer_records", "label": "Customer records", "kind": "data", "sensitivity": "private" }
  ]
}
```

| Field | Values |
|---|---|
| `credentials[].expires` | `short` (minutes or hours), `long` (days or more), `never` |
| `credentials[].scopes` | Strings as the provider names them. Shown, not scored, in v0.1. |
| `servers[].transport` | `stdio` or `http` |
| `servers[].credential` | Optional. The id of a credential. |
| `tools[].reads`, `tools[].writes` | Lists of resource ids |
| `resources[].kind` | `data`: a store inside the organization. `untrusted_source`: content anyone outside can write (inbound email, web pages, PR comments). Read only. `external`: a destination outside the organization (outbound email, public comments, an outside API). Write only. |
| `resources[].sensitivity` | Required for `data`, not allowed otherwise: `public`, `internal`, `private` |

How to model a tool: list every resource it can read or write with the permissions it actually has, not the ones you meant to use. A `send_email` tool that can mail any address writes an `external` resource. One that can only mail your own domain writes an internal `data` resource.
