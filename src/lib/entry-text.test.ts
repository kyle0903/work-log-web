// npm test — the 「結論：」 marker.
import { test } from "node:test";
import assert from "node:assert/strict";
import { conclusionText, isConclusion, oneLine, toggleConclusion } from "./entry-text.ts";

test("a conclusion starts with 結論： (full- or half-width colon)", () => {
  for (const t of ["結論：完成", "結論:完成", "  結論 ： 完成"]) assert.equal(isConclusion(t), true, t);
  for (const t of ["完成結論：", "Nginx升級：測試", ""]) assert.equal(isConclusion(t), false, t);
  assert.equal(conclusionText("結論： 完成 Nginx 升級"), "完成 Nginx 升級");
});

test("toggling adds or removes the prefix", () => {
  assert.equal(toggleConclusion("完成"), "結論：完成");
  assert.equal(toggleConclusion("結論：完成"), "完成");
  assert.equal(toggleConclusion(""), "結論：");
});

test("records are stored on one line", () => {
  assert.equal(oneLine("  第一行\n  第二行 "), "第一行 第二行");
});
