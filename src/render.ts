// Draws the reach graph as SVG. Every piece of config text goes in through
// textContent, never innerHTML, so a label like "<script>" stays text.

import { edgeKey as key, type Analysis, type Edge, type Leg } from "./analyze.ts";
import { BOX_H, BOX_W, layout } from "./layout.ts";
import type { AgentConfig } from "./model.ts";

const NS = "http://www.w3.org/2000/svg";
const MAX_CHARS = 26;

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}): SVGElementTagNameMap[K] {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

function text(x: number, y: number, value: string, cls: string): SVGTextElement {
  const t = el("text", { x, y, class: cls });
  t.textContent = value.length > MAX_CHARS ? value.slice(0, MAX_CHARS - 1) + "…" : value;
  return t;
}

/**
 * The reach graph for one config. `removed` are permissions a suggested cut
 * took away: they are drawn faint and struck through so the change is visible.
 */
export function renderGraph(cfg: AgentConfig, analysis: Analysis, removed: Edge[] = []): SVGSVGElement {
  const l = layout(cfg);
  const svg = el("svg", {
    viewBox: `0 0 ${l.width} ${l.height}`,
    role: "img",
    class: "graph",
  });
  const title = el("title");
  title.textContent = `Reach graph for ${cfg.agents.map((a) => a.label).join(", ")}`;
  svg.append(title);

  const legOf = new Map<string, Leg>();
  for (const leg of Object.keys(analysis.legs) as Leg[]) for (const e of analysis.legs[leg]) legOf.set(key(e), leg);
  const reachable = new Set(analysis.reachable);
  const tainted = new Set(analysis.tainted);

  const right = (id: string) => { const b = l.boxes.get(id)!; return [b.x + BOX_W, b.y + BOX_H / 2]; };
  const left = (id: string) => { const b = l.boxes.get(id)!; return [b.x, b.y + BOX_H / 2]; };
  const curve = (from: number[], to: number[]) => {
    const mid = (from[0] + to[0]) / 2;
    return `M${from[0]},${from[1]} C${mid},${from[1]} ${mid},${to[1]} ${to[0]},${to[1]}`;
  };

  const lines = el("g");
  for (const [a, b] of l.links) lines.append(el("path", { d: curve(right(a), left(b)), class: "link" }));
  for (const e of analysis.edges) {
    const leg = legOf.get(key(e));
    const cls = ["edge", e.mode, leg ? `leg leg-${leg}` : ""].join(" ").trim();
    lines.append(el("path", { d: curve(right(e.tool), left(e.resource)), class: cls }));
  }
  for (const e of removed) {
    lines.append(el("path", { d: curve(right(e.tool), left(e.resource)), class: "edge removed" }));
  }
  svg.append(lines);

  for (const box of l.boxes.values()) {
    const res = cfg.resources.find((r) => r.id === box.id);
    const classes = ["box", `col-${box.column}`];
    if (res) {
      classes.push(res.kind === "data" ? `data-${res.sensitivity}` : res.kind);
      if (!reachable.has(res.id)) classes.push("unreached");
      if (tainted.has(res.id)) classes.push("tainted");
    }
    const g = el("g", { class: classes.join(" ") });
    const tip = el("title");
    tip.textContent = `${box.label}\n${box.detail}${tainted.has(box.id) ? "\ncarries untrusted text from one agent to another" : ""}`;
    g.append(tip, el("rect", { x: box.x, y: box.y, width: BOX_W, height: BOX_H, rx: 6 }));
    g.append(text(box.x + 10, box.y + 19, box.label, "label"), text(box.x + 10, box.y + 35, box.detail, "detail"));
    svg.append(g);
  }
  return svg;
}
