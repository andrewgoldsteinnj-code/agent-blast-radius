// The config format: one or more agents, the MCP servers they connect to,
// their tools, the credentials those tools use, and the resources the tools
// can touch. Agents that share a resource form a chain (DECISIONS.md D9).
// SCHEMA.md documents it for people writing configs by hand.

export type Sensitivity = "public" | "internal" | "private";
export type Expiry = "short" | "long" | "never";

/** Something a tool can read from or write to. */
export interface Resource {
  id: string;
  label: string;
  /**
   * data: a store inside the organization (files, a database, a mailbox's contents).
   * untrusted_source: content anyone outside can write (inbound email, web pages, PR comments).
   * external: a destination outside the organization (outbound email, a public API, the open web).
   */
  kind: "data" | "untrusted_source" | "external";
  /** Only for kind "data". */
  sensitivity?: Sensitivity;
}

export interface Credential {
  id: string;
  label: string;
  expires: Expiry;
  /** The scopes as the provider names them. Informational in v0.1. */
  scopes: string[];
}

export interface Server {
  id: string;
  label: string;
  transport: "stdio" | "http";
  credential?: string;
}

export interface Tool {
  id: string;
  label: string;
  server: string;
  reads: string[];
  writes: string[];
}

export interface Agent {
  id: string;
  label: string;
  /** Ids of the MCP servers this agent connects to. A server can serve several agents. */
  servers: string[];
}

export interface AgentConfig {
  name: string;
  description: string;
  agents: Agent[];
  servers: Server[];
  tools: Tool[];
  credentials: Credential[];
  resources: Resource[];
}

/** Thrown for any config the analyzer refuses to read. */
export class ConfigError extends Error {}

const ID = /^[a-z][a-z0-9_-]{0,47}$/;
const MAX_LABEL = 120;
const MAX_ITEMS = 200;
/** Bigger inputs are refused before parsing, so a huge paste can't hang the tab. */
export const MAX_INPUT_BYTES = 200_000;

type Raw = Record<string, unknown>;

function isObject(v: unknown): v is Raw {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function str(o: Raw, key: string, where: string, max = MAX_LABEL): string {
  const v = o[key];
  if (typeof v !== "string" || v.length === 0) throw new ConfigError(`${where}: "${key}" must be a non-empty string`);
  if (v.length > max) throw new ConfigError(`${where}: "${key}" is longer than ${max} characters`);
  return v;
}

function id(o: Raw, key: string, where: string): string {
  const v = str(o, key, where);
  if (!ID.test(v)) {
    throw new ConfigError(`${where}: "${key}" must be lowercase letters, digits, _ or -, starting with a letter (got "${v}")`);
  }
  return v;
}

function oneOf<T extends string>(o: Raw, key: string, allowed: readonly T[], where: string): T {
  const v = o[key];
  if (typeof v !== "string" || !(allowed as readonly string[]).includes(v)) {
    throw new ConfigError(`${where}: "${key}" must be one of ${allowed.join(", ")}`);
  }
  return v as T;
}

function list(o: Raw, key: string, where: string): unknown[] {
  const v = o[key];
  if (!Array.isArray(v)) throw new ConfigError(`${where}: "${key}" must be a list`);
  if (v.length > MAX_ITEMS) throw new ConfigError(`${where}: "${key}" has more than ${MAX_ITEMS} entries`);
  return v;
}

function idList(o: Raw, key: string, where: string): string[] {
  return list(o, key, where).map((v, i) => {
    if (typeof v !== "string" || !ID.test(v)) throw new ConfigError(`${where}: "${key}"[${i}] is not a valid id`);
    return v;
  });
}

function objects(o: Raw, key: string): Raw[] {
  return list(o, key, "config").map((v, i) => {
    if (!isObject(v)) throw new ConfigError(`${key}[${i}] must be an object`);
    return v;
  });
}

/**
 * Parse and check a config. Every id must be unique across the whole config,
 * and every reference must point at something declared. Unknown keys are
 * ignored. Throws ConfigError with a message meant for the person editing it.
 */
export function parseConfig(text: string): AgentConfig {
  if (new TextEncoder().encode(text).length > MAX_INPUT_BYTES) {
    throw new ConfigError(`config is larger than ${MAX_INPUT_BYTES} bytes`);
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    throw new ConfigError(`not valid JSON: ${(e as Error).message}`);
  }
  return validateConfig(raw);
}

export function validateConfig(raw: unknown): AgentConfig {
  if (!isObject(raw)) throw new ConfigError("config must be a JSON object");

  const cfg: AgentConfig = {
    name: str(raw, "name", "config"),
    description: str(raw, "description", "config", 600),
    agents: [],
    resources: objects(raw, "resources").map((r, i) => {
      const where = `resources[${i}]`;
      const kind = oneOf(r, "kind", ["data", "untrusted_source", "external"] as const, where);
      const res: Resource = { id: id(r, "id", where), label: str(r, "label", where), kind };
      if (kind === "data") res.sensitivity = oneOf(r, "sensitivity", ["public", "internal", "private"] as const, where);
      else if (r.sensitivity !== undefined) throw new ConfigError(`${where}: "sensitivity" only applies to kind "data"`);
      return res;
    }),
    credentials: objects(raw, "credentials").map((c, i) => {
      const where = `credentials[${i}]`;
      const scopes = list(c, "scopes", where).map((s, j) => {
        if (typeof s !== "string" || s.length === 0 || s.length > MAX_LABEL) {
          throw new ConfigError(`${where}: "scopes"[${j}] must be a short string`);
        }
        return s;
      });
      return {
        id: id(c, "id", where),
        label: str(c, "label", where),
        expires: oneOf(c, "expires", ["short", "long", "never"] as const, where),
        scopes,
      };
    }),
    servers: objects(raw, "servers").map((s, i) => {
      const where = `servers[${i}]`;
      const srv: Server = {
        id: id(s, "id", where),
        label: str(s, "label", where),
        transport: oneOf(s, "transport", ["stdio", "http"] as const, where),
      };
      if (s.credential !== undefined) srv.credential = id(s, "credential", where);
      return srv;
    }),
    tools: objects(raw, "tools").map((t, i) => {
      const where = `tools[${i}]`;
      return {
        id: id(t, "id", where),
        label: str(t, "label", where),
        server: id(t, "server", where),
        reads: idList(t, "reads", where),
        writes: idList(t, "writes", where),
      };
    }),
  };

  // "agents" lists each agent and its servers. The v0.1 shorthand "agent" (one
  // agent, connected to every server) still loads, so older files keep working.
  if (raw.agents !== undefined && raw.agent !== undefined) {
    throw new ConfigError('config: use "agents" or "agent", not both');
  }
  if (raw.agents !== undefined) {
    cfg.agents = objects(raw, "agents").map((a, i) => {
      const where = `agents[${i}]`;
      return { id: id(a, "id", where), label: str(a, "label", where), servers: idList(a, "servers", where) };
    });
    if (cfg.agents.length === 0) throw new ConfigError('config: "agents" must list at least one agent');
  } else if (isObject(raw.agent)) {
    cfg.agents = [{ id: id(raw.agent, "id", "agent"), label: str(raw.agent, "label", "agent"), servers: cfg.servers.map((s) => s.id) }];
  } else {
    throw new ConfigError('config: "agents" must be a list of agents');
  }

  // Ids are unique across every kind, so the graph can key nodes by id alone.
  const seen = new Set<string>();
  for (const item of [...cfg.agents, ...cfg.resources, ...cfg.credentials, ...cfg.servers, ...cfg.tools]) {
    if (seen.has(item.id)) throw new ConfigError(`duplicate id "${item.id}"`);
    seen.add(item.id);
  }

  const resources = new Map(cfg.resources.map((r) => [r.id, r]));
  const credentials = new Set(cfg.credentials.map((c) => c.id));
  const servers = new Set(cfg.servers.map((s) => s.id));
  for (const s of cfg.servers) {
    if (s.credential !== undefined && !credentials.has(s.credential)) {
      throw new ConfigError(`server "${s.id}" uses unknown credential "${s.credential}"`);
    }
  }
  const connected = new Set<string>();
  for (const a of cfg.agents) {
    for (const s of a.servers) {
      if (!servers.has(s)) throw new ConfigError(`agent "${a.id}" connects to unknown server "${s}"`);
      connected.add(s);
    }
    if (new Set(a.servers).size !== a.servers.length) throw new ConfigError(`agent "${a.id}" lists a server twice`);
  }
  for (const s of cfg.servers) {
    if (!connected.has(s.id)) throw new ConfigError(`server "${s.id}" is not connected to any agent`);
  }
  for (const t of cfg.tools) {
    if (!servers.has(t.server)) throw new ConfigError(`tool "${t.id}" is on unknown server "${t.server}"`);
    for (const r of t.reads) {
      const res = resources.get(r);
      if (!res) throw new ConfigError(`tool "${t.id}" reads unknown resource "${r}"`);
      if (res.kind === "external") throw new ConfigError(`tool "${t.id}" reads "${r}", but external resources can only be written to`);
    }
    for (const w of t.writes) {
      const res = resources.get(w);
      if (!res) throw new ConfigError(`tool "${t.id}" writes unknown resource "${w}"`);
      if (res.kind === "untrusted_source") {
        throw new ConfigError(`tool "${t.id}" writes "${w}", but untrusted sources can only be read from`);
      }
    }
  }
  return cfg;
}
