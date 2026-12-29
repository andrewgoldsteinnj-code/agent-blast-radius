// Page wiring. Runs entirely in the browser: no fetch, no storage, no
// third-party code. The page's Content-Security-Policy also blocks network calls.

import { analyze, applyCut, LEG_LABEL, type Analysis, type CutOption, type Leg } from "./analyze.ts";
import { importMcpConfig } from "./importer.ts";
import { ConfigError, MAX_INPUT_BYTES, parseConfig, type AgentConfig } from "./model.ts";
import { renderGraph } from "./render.ts";
import { SAMPLES, sampleFromHash } from "./samples.ts";

function $<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`missing #${id}`);
  return node as T;
}

function h<K extends keyof HTMLElementTagNameMap>(tag: K, textValue = "", cls = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (textValue) node.textContent = textValue;
  if (cls) node.className = cls;
  return node;
}

const picker = $<HTMLSelectElement>("sample");
const editor = $<HTMLTextAreaElement>("config");
const fileInput = $<HTMLInputElement>("file");
const errorBox = $("error");
const notice = $("notice");
const mcpInput = $<HTMLInputElement>("mcpfile");
const results = $("results");

/**
 * A box that scrolls sideways when its content is wider than the screen (a
 * phone), so the page itself never does. The graph and the agent table sit in
 * one. It can take focus, so a keyboard can scroll it.
 */
function scrollBox(child: Element, label: string): HTMLElement {
  const box = h("div", "", "scroll-x");
  box.tabIndex = 0;
  box.setAttribute("role", "region");
  box.setAttribute("aria-label", label);
  box.append(child);
  return box;
}

function scoreCard(title: string, a: Analysis): HTMLElement {
  const card = h("div", "", `score band-${a.band}`);
  card.append(h("div", title, "score-title"), h("div", String(a.score), "score-number"), h("div", a.band, "score-band"));
  return card;
}

function findingsList(a: Analysis): HTMLElement {
  const table = h("table", "", "findings");
  const head = h("tr");
  head.append(h("th", "Points"), h("th", "Rule"), h("th", "Why"));
  table.append(head);
  for (const f of a.findings) {
    const row = h("tr", "", f.rule === "TRIFECTA" ? "trifecta-row" : "");
    const why = h("td", f.message);
    why.append(h("div", f.subjects.join(", "), "subjects"));
    row.append(h("td", `+${f.points}`, "points"), h("td", f.rule, "rule"), why);
    table.append(row);
  }
  if (a.findings.length === 0) {
    const row = h("tr");
    const cell = h("td", "No findings.");
    cell.colSpan = 3;
    row.append(cell);
    table.append(row);
  }
  return table;
}

const LEG_COLUMNS: Array<[Leg, string]> = [
  ["untrusted_input", "Untrusted input"],
  ["private_data", "Private data"],
  ["egress", "Way out"],
];

/** One row per agent: which legs it has, and which stores pass it untrusted text. Shown when there are several agents. */
function agentTable(cfg: AgentConfig, a: Analysis): HTMLElement {
  const label = (id: string) => cfg.resources.find((r) => r.id === id)?.label ?? id;
  const table = h("table", "", "findings agents");
  const head = h("tr");
  head.append(h("th", "Agent"), ...LEG_COLUMNS.map(([, title]) => h("th", title)), h("th", "Trifecta"));
  table.append(head);
  for (const ag of a.agents) {
    const row = h("tr", "", ag.trifecta ? "trifecta-row" : "");
    row.append(h("td", cfg.agents.find((x) => x.id === ag.agent)?.label ?? ag.agent));
    for (const [leg] of LEG_COLUMNS) {
      const n = ag.legs[leg].length;
      const cell = h("td", n === 0 ? "no" : `yes (${n})`, n === 0 ? "" : "yes");
      if (leg === "untrusted_input" && ag.taintedReads.length > 0) {
        cell.append(h("div", `passed on through ${ag.taintedReads.map(label).join(", ")}`, "subjects"));
      }
      row.append(cell);
    }
    row.append(h("td", ag.trifecta ? "yes" : "no", ag.trifecta ? "yes" : ""));
    table.append(row);
  }
  return table;
}

function cutDescription(cfg: AgentConfig, cut: CutOption): string {
  const label = (id: string) => cfg.tools.find((t) => t.id === id)?.label ?? cfg.resources.find((r) => r.id === id)?.label ?? id;
  const parts = cut.edges.map((e) => `${label(e.tool)} ${e.mode === "read" ? "reading" : "writing"} ${label(e.resource)}`);
  return `Remove ${LEG_LABEL[cut.leg]}: ${parts.join("; ")}`;
}

function verdictText(cfg: AgentConfig, a: Analysis): string {
  if (!a.trifecta) return "No lethal trifecta.";
  if (cfg.agents.length === 1) return "Lethal trifecta found: untrusted input, private data and a way out, all in one agent.";
  const names = a.agents.filter((x) => x.trifecta).map((x) => cfg.agents.find((y) => y.id === x.agent)?.label ?? x.agent);
  const chained = a.agents.some((x) => x.trifecta && x.taintedReads.length > 0);
  return `Lethal trifecta found in ${names.join(", ")}` +
    (chained ? ": part of its untrusted input is passed on by another agent through a shared store." : ".");
}

function show(cfg: AgentConfig): void {
  const before = analyze(cfg);
  results.replaceChildren();

  const top = h("section", "", "summary");
  top.append(scoreCard("Risk score", before));
  const verdict = h("div", "", "verdict");
  verdict.append(
    h("h2", cfg.name),
    h("p", cfg.description),
    h("p", verdictText(cfg, before), before.trifecta ? "flag bad" : "flag ok"),
  );
  top.append(verdict);
  results.append(top);

  const several = cfg.agents.length > 1;
  if (several) results.append(h("h3", "Each agent's legs"), scrollBox(agentTable(cfg, before), "Each agent's legs"));
  results.append(
    h("h3", several ? "What these agents can reach" : "What this agent can reach"),
    legend(),
    h("p", "On a narrow screen, scroll the graph sideways.", "hint graph-hint"),
    scrollBox(renderGraph(cfg, before), "Reach graph"),
  );
  results.append(h("h3", "Where the score comes from"), findingsList(before));

  if (before.cuts.length === 0) return;

  results.append(
    h("h3", "Smallest cuts that break the trifecta"),
    h("p", "Each option removes one leg of the trifecta from every agent that has all three. They are listed by how few " +
      "permissions they take away. " +
      "Pick one to see the result.", "hint"),
  );
  const options = h("div", "", "cuts");
  const after = h("div", "", "after");
  before.cuts.forEach((cut, i) => {
    const button = h("button", `${cut.edges.length} cut${cut.edges.length === 1 ? "" : "s"}: ${cutDescription(cfg, cut)}`);
    button.type = "button";
    button.addEventListener("click", () => {
      for (const b of options.querySelectorAll("button")) b.classList.remove("chosen");
      button.classList.add("chosen");
      const cutCfg = applyCut(cfg, cut.edges);
      const a = analyze(cutCfg);
      after.replaceChildren();
      const cards = h("div", "", "summary");
      cards.append(scoreCard("Before", before), scoreCard("After", a));
      after.append(cards, scrollBox(renderGraph(cutCfg, a, cut.edges), "Reach graph after the cut"), findingsList(a));
    });
    options.append(button);
    if (i === 0) queueMicrotask(() => button.click());
  });
  results.append(options, after);
}

function legend(): HTMLElement {
  const box = h("div", "", "legend");
  const items: Array<[string, string]> = [
    ["leg-untrusted_input", "reads untrusted input"],
    ["leg-private_data", "reads private data"],
    ["leg-egress", "sends data out"],
    ["plain", "other read or write"],
    ["removed", "removed by the chosen cut"],
    ["tainted", "store that passes untrusted text between agents"],
  ];
  for (const [cls, label] of items) {
    const item = h("span", "", "legend-item");
    item.append(h("span", "", `swatch ${cls}`), document.createTextNode(label));
    box.append(item);
  }
  return box;
}

function run(): void {
  errorBox.textContent = "";
  notice.replaceChildren();
  try {
    show(parseConfig(editor.value));
  } catch (e) {
    results.replaceChildren();
    errorBox.textContent = e instanceof ConfigError ? `Can't read this config: ${e.message}` : `Unexpected error: ${String(e)}`;
  }
}

function loadSample(i: number): void {
  editor.value = JSON.stringify(SAMPLES[i], null, 2);
  run();
}

SAMPLES.forEach((s, i) => {
  const opt = h("option", s.name);
  opt.value = String(i);
  picker.append(opt);
});
picker.addEventListener("change", () => {
  loadSample(Number(picker.value));
  history.replaceState(null, "", `#sample=${Number(picker.value) + 1}`);
});
$("analyze").addEventListener("click", run);
fileInput.addEventListener("change", async () => {
  const file = fileInput.files?.[0];
  if (!file) return;
  if (file.size > MAX_INPUT_BYTES) {
    results.replaceChildren();
    errorBox.textContent = `Can't read this config: the file is larger than ${MAX_INPUT_BYTES} bytes`;
    return;
  }
  // Read locally; the file never leaves the browser.
  editor.value = await file.text();
  run();
});
mcpInput.addEventListener("change", async () => {
  const file = mcpInput.files?.[0];
  if (!file) return;
  if (file.size > MAX_INPUT_BYTES) {
    results.replaceChildren();
    errorBox.textContent = `Can't read this config: the file is larger than ${MAX_INPUT_BYTES} bytes`;
    return;
  }
  // Read locally. Only server and setting names are used; no value is copied.
  try {
    const { config, notes } = importMcpConfig(await file.text());
    editor.value = JSON.stringify(config, null, 2);
    run();
    const list = h("ul");
    for (const n of notes) list.append(h("li", n));
    notice.replaceChildren(list);
  } catch (e) {
    results.replaceChildren();
    errorBox.textContent = e instanceof ConfigError ? `Can't import this config: ${e.message}` : `Unexpected error: ${String(e)}`;
  }
});
const start = sampleFromHash(location.hash, SAMPLES.length);
picker.value = String(start);
loadSample(start);
