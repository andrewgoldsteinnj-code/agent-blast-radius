// Turns an MCP client config (Claude Desktop, Cursor, VS Code style) into a
// DRAFT of this tool's config. It reads only the names of servers and of
// environment variables. It never copies commands, arguments, URLs, headers or
// values, because those can hold secrets. Tools are left for the person to fill
// in: the client config says which servers an agent connects to, not what each
// server's tools can read or write.

import { ConfigError, MAX_INPUT_BYTES, type AgentConfig } from "./model.ts";

const MAX_SERVERS = 50;
const SECRET_NAME = /(key|token|secret|password|passwd|pat|auth|credential|bearer)/i;

export interface ImportResult {
  config: AgentConfig;
  notes: string[];
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Lowercase letters, digits, `_` and `-`, starting with a letter, at most 40 characters. */
function slug(name: string, used: Set<string>): string {
  let base = name.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  if (!/^[a-z]/.test(base)) base = `s-${base}`.replace(/-+$/, "");
  base = base.slice(0, 40).replace(/-+$/, "") || "server";
  let candidate = base;
  for (let n = 2; used.has(candidate); n++) candidate = `${base.slice(0, 36)}-${n}`;
  used.add(candidate);
  return candidate;
}

export function importMcpConfig(text: string): ImportResult {
  if (text.length > MAX_INPUT_BYTES) throw new ConfigError(`input is larger than ${MAX_INPUT_BYTES} bytes`);
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new ConfigError("input is not valid JSON");
  }
  const table = isObject(raw) ? (isObject(raw.mcpServers) ? raw.mcpServers : isObject(raw.servers) ? raw.servers : undefined) : undefined;
  if (!table) throw new ConfigError('expected an object with "mcpServers" (Claude Desktop, Cursor) or "servers" (VS Code)');
  const names = Object.keys(table);
  if (names.length === 0) throw new ConfigError("the config lists no MCP servers");
  if (names.length > MAX_SERVERS) throw new ConfigError(`more than ${MAX_SERVERS} servers`);

  const used = new Set<string>(["agent"]);
  const notes: string[] = [];
  const servers: AgentConfig["servers"] = [];
  const tools: AgentConfig["tools"] = [];
  const credentials: AgentConfig["credentials"] = [];

  for (const name of names) {
    const entry = table[name];
    if (!isObject(entry)) throw new ConfigError(`server "${name.slice(0, 40)}" is not an object`);
    const sid = slug(name, used);
    const label = name.slice(0, 120);
    const hasUrl = typeof entry.url === "string";
    const transport = hasUrl || entry.type === "http" || entry.type === "sse" ? "http" : "stdio";

    // Names only: environment variables and header names that look like secrets.
    const envNames = isObject(entry.env) ? Object.keys(entry.env) : [];
    const headerNames = isObject(entry.headers) ? Object.keys(entry.headers) : [];
    const secretNames = [...envNames, ...headerNames].filter((n) => SECRET_NAME.test(n));

    const server: AgentConfig["servers"][number] = { id: sid, label, transport };
    if (secretNames.length > 0) {
      const cid = slug(`${sid}-credential`, used);
      credentials.push({
        id: cid,
        label: `Credential for ${label} (${secretNames.slice(0, 3).join(", ").slice(0, 80)})`,
        expires: "never",
        scopes: [],
      });
      server.credential = cid;
      notes.push(`${label}: found ${secretNames.length} secret-looking setting name(s); set expiry and scopes by hand ("never" is the cautious default).`);
    }
    servers.push(server);
    tools.push({ id: slug(`${sid}-tools`, used), label: `${label} tools (fill in)`, server: sid, reads: [], writes: [] });
  }

  notes.unshift(
    "This is a draft. Tools have no reads or writes yet, so the score is not meaningful until you add the resources each server's tools can read and write.",
  );
  const config: AgentConfig = {
    name: "Imported MCP client config (draft)",
    description: "Draft made from an MCP client config. Add resources and what each tool reads and writes before trusting the score.",
    agents: [{ id: "agent", label: "Agent", servers: servers.map((s) => s.id) }],
    servers,
    tools,
    credentials,
    resources: [],
  };
  return { config, notes };
}
