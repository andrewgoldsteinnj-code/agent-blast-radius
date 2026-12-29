// Static checks that keep the phone layout from quietly coming undone. They
// read the stylesheet and src/main.ts as text. They do not lay anything out:
// the real check is opening the page at phone widths in a browser, which
// PROGRESS.md records for each change to the layout.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

/** The text of the first rule whose selector line contains `selector`. */
function rule(css: string, selector: string): string {
  const start = css.indexOf(selector);
  assert.ok(start >= 0, `no rule for ${selector}`);
  const open = css.indexOf("{", start);
  return css.slice(open + 1, css.indexOf("}", open));
}

test("the sample picker and buttons can shrink to the screen (a long sample name pushed the page sideways)", () => {
  const css = read("site/style.css");
  assert.match(rule(css, "select, button"), /max-width:\s*100%/);
  assert.match(rule(css, ".controls label"), /max-width:\s*100%/);
});

test("wide pieces scroll sideways inside their own box instead of widening the page", () => {
  const css = read("site/style.css");
  assert.match(rule(css, ".scroll-x {"), /overflow-x:\s*auto/);
  assert.match(css, /@media \(max-width: 40rem\)[\s\S]*\.scroll-x > \.graph\s*{[^}]*min-width:\s*\d+px/);
});

test("the findings tables stack into rows on a phone", () => {
  const css = read("site/style.css");
  assert.match(css, /@media \(max-width: 40rem\)[\s\S]*\.findings:not\(\.agents\) tr\s*{[^}]*display:\s*grid/);
});

test("main.ts puts the graph and the agent table in a scroll box that a keyboard can reach", () => {
  const main = read("src/main.ts");
  const bareGraphs = main.match(/(?<!scrollBox\()renderGraph\(/g) ?? [];
  assert.equal(bareGraphs.length, 0, "every renderGraph(...) call sits inside scrollBox(...)");
  assert.match(main, /scrollBox\(agentTable\(/);
  assert.match(main, /tabIndex\s*=\s*0/);
  assert.match(main, /setAttribute\("role", "region"\)/);
  assert.match(main, /setAttribute\("aria-label"/);
});
