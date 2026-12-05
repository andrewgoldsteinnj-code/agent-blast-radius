// Pure analysis: no DOM, no network. Everything here is covered by tests/.

import type { AgentConfig, Resource } from "./model.ts";

/** One permission: a tool reading or writing one resource. */
export interface Edge {
  tool: string;
  resource: string;
  mode: "read" | "write";
}

/** The three ingredients of the lethal trifecta. */
export type Leg = "untrusted_input" | "private_data" | "egress";

export interface Finding {
  rule: string;
  points: number;
  message: string;
  /** Ids of the tools, resources or credentials the finding is about. */
  subjects: string[];
}

export interface CutOption {
  leg: Leg;
  /** Removing every one of these permissions removes the leg, which breaks the trifecta. */
  edges: Edge[];
}

export interface Analysis {
  edges: Edge[];
  legs: Record<Leg, Edge[]>;
  trifecta: boolean;
  findings: Finding[];
  score: number;
  band: "low" | "medium" | "high" | "critical";
  /** Every way to break the trifecta by removing one leg, fewest permissions first. Empty without a trifecta. */
  cuts: CutOption[];
  /** Resources the agent can touch through at least one tool. */
  reachable: string[];
}

/**
 * Points per rule. Kept in one place so the page can show where every point
 * came from. The weights are judgment calls, documented in DECISIONS.md (D3).
 */
export const POINTS = {
  TRIFECTA: 40,
  UNTRUSTED_TO_EGRESS: 10,
  UNTRUSTED_INPUT: 5,
  PRIVATE_READ: 5,
  PRIVATE_WRITE: 5,
  INTERNAL_READ: 2,
  EGRESS: 5,
  CREDENTIAL_NEVER_EXPIRES: 10,
  CREDENTIAL_LONG_LIVED: 5,
} as const;

/** When two legs need the same number of cuts, suggest them in this order (DECISIONS.md D4). */
const LEG_ORDER: Leg[] = ["egress", "untrusted_input", "private_data"];

export const LEG_LABEL: Record<Leg, string> = {
  untrusted_input: "untrusted input",
  private_data: "private data",
  egress: "a way to send data out",
};

function legOf(edge: Edge, res: Resource): Leg | null {
  if (edge.mode === "read" && res.kind === "untrusted_source") return "untrusted_input";
  if (edge.mode === "read" && res.kind === "data" && res.sensitivity === "private") return "private_data";
  if (edge.mode === "write" && res.kind === "external") return "egress";
  return null;
}

export function edgesOf(cfg: AgentConfig): Edge[] {
  const out: Edge[] = [];
  for (const t of cfg.tools) {
    for (const r of t.reads) out.push({ tool: t.id, resource: r, mode: "read" });
    for (const w of t.writes) out.push({ tool: t.id, resource: w, mode: "write" });
  }
  return out;
}

function uniq(xs: string[]): string[] {
  return [...new Set(xs)];
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

export function bandOf(score: number): Analysis["band"] {
  if (score >= 75) return "critical";
  if (score >= 50) return "high";
  if (score >= 25) return "medium";
  return "low";
}

export function analyze(cfg: AgentConfig): Analysis {
  const resources = new Map(cfg.resources.map((r) => [r.id, r]));
  const edges = edgesOf(cfg);
  const legs: Record<Leg, Edge[]> = { untrusted_input: [], private_data: [], egress: [] };
  for (const e of edges) {
    const leg = legOf(e, resources.get(e.resource)!);
    if (leg) legs[leg].push(e);
  }

  const has = (leg: Leg) => legs[leg].length > 0;
  const trifecta = has("untrusted_input") && has("private_data") && has("egress");
  const findings: Finding[] = [];

  if (trifecta) {
    findings.push({
      rule: "TRIFECTA",
      points: POINTS.TRIFECTA,
      message:
        "Lethal trifecta: this agent reads untrusted input, can read private data and can send data out. " +
        "Text planted in the untrusted input can tell it to send the private data out.",
      subjects: uniq([...legs.untrusted_input, ...legs.private_data, ...legs.egress].map((e) => e.tool)),
    });
  } else if (has("untrusted_input") && has("egress")) {
    findings.push({
      rule: "UNTRUSTED_TO_EGRESS",
      points: POINTS.UNTRUSTED_TO_EGRESS,
      message:
        "Untrusted input and a way out, without private data: planted text can make the agent send things " +
        "out in your name, or leak whatever internal data it can read.",
      subjects: uniq([...legs.untrusted_input, ...legs.egress].map((e) => e.tool)),
    });
  }

  const perResource = (rule: keyof typeof POINTS, ids: string[], text: (n: number) => string) => {
    const unique = uniq(ids);
    if (unique.length === 0) return;
    findings.push({ rule, points: POINTS[rule] * unique.length, message: text(unique.length), subjects: unique });
  };

  perResource("UNTRUSTED_INPUT", legs.untrusted_input.map((e) => e.resource),
    (n) => `Reads ${plural(n, "untrusted source", "untrusted sources")}.`);
  perResource("PRIVATE_READ", legs.private_data.map((e) => e.resource),
    (n) => `Can read ${plural(n, "private data store", "private data stores")}.`);
  perResource("PRIVATE_WRITE",
    edges.filter((e) => e.mode === "write" && resources.get(e.resource)!.sensitivity === "private").map((e) => e.resource),
    (n) => `Can change or delete ${plural(n, "private data store", "private data stores")}.`);
  perResource("INTERNAL_READ",
    edges.filter((e) => e.mode === "read" && resources.get(e.resource)!.sensitivity === "internal").map((e) => e.resource),
    (n) => `Can read ${plural(n, "internal data store", "internal data stores")}.`);
  perResource("EGRESS", legs.egress.map((e) => e.resource),
    (n) => `Can send data to ${plural(n, "outside destination", "outside destinations")}.`);

  // Only credentials a connected server actually uses count.
  const used = uniq(cfg.servers.flatMap((s) => (s.credential ? [s.credential] : [])));
  const creds = cfg.credentials.filter((c) => used.includes(c.id));
  perResource("CREDENTIAL_NEVER_EXPIRES", creds.filter((c) => c.expires === "never").map((c) => c.id),
    (n) => `${plural(n, "credential never expires", "credentials never expire")}: a leaked copy works until someone revokes it.`);
  perResource("CREDENTIAL_LONG_LIVED", creds.filter((c) => c.expires === "long").map((c) => c.id),
    (n) => `${plural(n, "credential lives", "credentials live")} for days or longer.`);

  const score = Math.min(100, findings.reduce((sum, f) => sum + f.points, 0));
  const cuts: CutOption[] = trifecta
    ? LEG_ORDER.map((leg) => ({ leg, edges: legs[leg] })).sort((a, b) => a.edges.length - b.edges.length)
    : [];

  return {
    edges,
    legs,
    trifecta,
    findings,
    score,
    band: bandOf(score),
    cuts,
    reachable: uniq(edges.map((e) => e.resource)),
  };
}

/** A copy of the config with the given permissions removed. The input is not changed. */
export function applyCut(cfg: AgentConfig, remove: Edge[]): AgentConfig {
  const gone = new Set(remove.map((e) => `${e.tool}\u0000${e.mode}\u0000${e.resource}`));
  const keep = (tool: string, mode: Edge["mode"]) => (r: string) => !gone.has(`${tool}\u0000${mode}\u0000${r}`);
  return {
    ...cfg,
    tools: cfg.tools.map((t) => ({
      ...t,
      reads: t.reads.filter(keep(t.id, "read")),
      writes: t.writes.filter(keep(t.id, "write")),
    })),
  };
}
