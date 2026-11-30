#!/usr/bin/env node
/**
 * Curia 2.7 维护方自测套件（零依赖，Node >= 18，仅留母仓不随载荷分发）。
 * 用法：node --test test/check-docs.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const CHECKER = join(REPO_ROOT, 'template', '.agents', 'tools', 'check-docs.mjs');
const INIT = join(REPO_ROOT, 'bin', 'init.mjs');
const TEMPLATE = join(REPO_ROOT, 'template');

const runNode = (script, args, cwd) => spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' });
const mkTmp = (prefix) => mkdtempSync(join(tmpdir(), prefix));

function writeTree(root, files) {
  for (const [rel, content] of Object.entries(files)) {
    const abs = join(root, rel);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, content);
  }
}

test('载荷自身 template/ 严格自检通过且 --health 退出 0', () => {
  const r = runNode(CHECKER, ['--strict'], TEMPLATE);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /告警 0 条/);

  const h = runNode(CHECKER, ['--health'], TEMPLATE);
  assert.equal(h.status, 0, h.stdout + h.stderr);
  assert.match(h.stdout, /上游载荷：10\/10 齐全/);
  assert.match(h.stdout, /CLAUDE\.md=symlink-ok/);
  assert.match(h.stdout, /AGENTS\.md：linked/);
});

test('空集断言与根锚点缺失断言（均退出 2）', () => {
  const empty = mkTmp('curia-empty-');
  try {
    const r1 = runNode(CHECKER, ['--strict', empty], REPO_ROOT);
    assert.equal(r1.status, 2);
    assert.match(r1.stderr, /未检查任何文件/);

    const r2 = runNode(CHECKER, [], empty);
    assert.equal(r2.status, 2);
    assert.match(r2.stderr, /根锚点缺失/);
  } finally {
    rmSync(empty, { recursive: true, force: true });
  }
});

test('组 0-3 四类坏样例全部必触发', () => {
  const dir = mkTmp('curia-bad-');
  try {
    writeTree(dir, {
      '.agents/plans/2026-11-28-bad-utf8.md': '# 坏编码\n\nType: plan\nStatus: active\nUpdated: 2026-11-28\n\n\uFFFD\n',
      '.agents/plans/mod2/design.md': '# mod2 总体设计\n\nType: spec\nStatus: active\nUpdated: 2026-11-28\n',
      '.agents/plans/2026-11-28-wrong-home.md': '# 走错家\n\nType: survey\nStatus: current\nUpdated: 2026-11-28\n',
      '.agents/plans/2026-11-28-broken-link.md': '# 断链\n\nType: plan\nStatus: active\nUpdated: 2026-11-28\n\n看 [不存在](../nope.md)。\n',
    });
    const r = runNode(CHECKER, ['--strict'], dir);
    assert.equal(r.status, 1);
    for (const g of [0, 1, 2, 3]) assert.match(r.stdout, new RegExp(`组 ${g} ·`), r.stdout);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('2.7 修复 1：Superseded-by 终结于 done 计划合法，且 done 历史文档引用 superseded 豁免', () => {
  const dir = mkTmp('curia-sup-done-');
  try {
    writeTree(dir, {
      '.agents/plans/2026-11-01-old-plan.md': '# 旧计划\n\nType: plan\nStatus: superseded\nUpdated: 2026-11-10\nSuperseded-by: [新计划](./2026-11-10-new-plan.md)\n',
      '.agents/plans/2026-11-10-new-plan.md': '# 新计划\n\nType: plan\nStatus: done\nUpdated: 2026-11-20\n\n替代 [旧计划](./2026-11-01-old-plan.md) 并已圆满完成。\n',
      '.agents/plans/2026-11-25-active-plan.md': '# 活跃计划\n\nType: plan\nStatus: active\nUpdated: 2026-11-25\n\n参考 [新计划](./2026-11-10-new-plan.md)。\n',
    });
    const r = runNode(CHECKER, ['--strict'], dir);
    assert.equal(r.status, 0, r.stdout + r.stderr);

    // 活跃计划若仍直接引用 superseded 文档，组 3 依然必报
    writeFileSync(join(dir, '.agents/plans/2026-11-25-active-plan.md'),
      '# 活跃计划\n\nType: plan\nStatus: active\nUpdated: 2026-11-25\n\n参考 [旧计划](./2026-11-01-old-plan.md)。\n');
    const r2 = runNode(CHECKER, ['--strict'], dir);
    assert.equal(r2.status, 1);
    assert.match(r2.stdout, /引用了已被取代的文档 2026-11-01-old-plan\.md，现行版本是 2026-11-10-new-plan\.md/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('2.7 修复 2：相对链接逃出工作区根（跨仓爬升）必报组 3', () => {
  const parent = mkTmp('curia-escape-');
  try {
    const repo = join(parent, 'repo-a');
    const sibling = join(parent, 'repo-b');
    writeTree(sibling, { 'README.md': '# 兄弟仓\n' });
    writeTree(repo, {
      '.agents/plans/2026-11-28-cross.md': '# 跨仓\n\nType: plan\nStatus: active\nUpdated: 2026-11-28\n\n看 [兄弟仓](../../../repo-b/README.md)。\n',
    });
    const r = runNode(CHECKER, ['--strict'], repo);
    assert.equal(r.status, 1);
    assert.match(r.stdout, /相对链接逃出工作区根/);
  } finally {
    rmSync(parent, { recursive: true, force: true });
  }
});

test('2.7 修复 3：Monorepo 外层根错跑子包检查器必退出 2', () => {
  const mono = mkTmp('curia-mono-');
  try {
    const subChecker = join(mono, 'packages/sub/.agents/tools/check-docs.mjs');
    writeTree(mono, {
      'docs/outer.md': '# 外层文档\n',
      'packages/sub/.agents/plans/2026-11-28-p.md': '# 子包计划\n\nType: plan\nStatus: active\nUpdated: 2026-11-28\n',
    });
    mkdirSync(dirname(subChecker), { recursive: true });
    writeFileSync(subChecker, readFileSync(CHECKER));

    // 从外层根跑子包脚本 → 退出 2
    const bad = runNode(subChecker, [], mono);
    assert.equal(bad.status, 2);
    assert.match(bad.stderr, /跨子包错根调用/);

    // 进入子包根跑 → 退出 0（且允许子包文档链回同 monorepo 根下的外层文档，不误判跨仓逃逸）
    writeFileSync(join(mono, '.git'), 'gitdir: fake\n');
    writeFileSync(join(mono, 'packages/sub/.agents/plans/2026-11-28-p.md'),
      '# 子包计划\n\nType: plan\nStatus: active\nUpdated: 2026-11-28\n\n见 [外层文档](../../../../docs/outer.md)。\n');
    const ok = runNode(subChecker, ['--strict'], join(mono, 'packages/sub'));
    assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  } finally {
    rmSync(mono, { recursive: true, force: true });
  }
});

test('2.7 修复 4：总规格错指子目录 README 必报组 3；显式纯文件扫描无 stderr 噪音', () => {
  const dir = mkTmp('curia-mislink-');
  try {
    writeTree(dir, {
      'README.md': '# 项目根\n\n看 [总规格](.agents/README.md)。\n',
      '.agents/README.md': '# Curia 2.7 文档管理规范\n',
      '.agents/notes/README.md': '# notes\n',
      '.agents/notes/implemented/arch/2026-11-28-n.md': '# Agent Note: 错链\n\nStatus: implemented\n\n见 [总规格](../../README.md)。\n',
    });
    const r = runNode(CHECKER, ['--strict'], dir);
    assert.equal(r.status, 1);
    assert.match(r.stdout, /指代总规格，但实际解析到 \.agents\/notes\/README\.md/);

    const f = runNode(CHECKER, ['--strict', 'README.md'], dir);
    assert.equal(f.status, 0, f.stdout + f.stderr);
    assert.equal(f.stderr.trim(), '', '纯文件显式扫描不应向 stderr 吐噪音');
    assert.match(f.stdout, /结构组未执行/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('2.7 笔记可选 Superseded-by 行合法且链接受组 3 保护', () => {
  const dir = mkTmp('curia-note-sup-');
  try {
    writeTree(dir, {
      '.agents/notes/implemented/2026-11-01-old.md': '# Agent Note: 旧决策\n\nStatus: implemented\nSuperseded-by: [新决策](./2026-11-28-new.md)\n',
      '.agents/notes/implemented/2026-11-28-new.md': '# Agent Note: 新决策\n\nStatus: implemented\n',
    });
    const r = runNode(CHECKER, ['--strict'], dir);
    assert.equal(r.status, 0, r.stdout + r.stderr);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('2.7 --health 腐烂雷达（linked 态、占位符、体积、矛盾、野生目录、影子目录）与 --links-to', () => {
  const dir = mkTmp('curia-health-');
  try {
    writeTree(dir, {
      'AGENTS.md': '# 项目规则\n\n见 `.agents/README.md`。\n\n<你的项目>/\n' + 'x'.repeat(21000) + '\n',
      '.agents/README.md': '# Curia 2.7 文档管理规范\n',
      '.agents/GLOSSARY.md': '# 术语表\n\n## 你的领域（示例）\n',
      '.agents/plans/2026-10-01-contradict-draft.md': '# 草稿矛盾\n\nType: plan\nStatus: draft\nUpdated: 2026-10-01\n\n- [x] 已完成\n',
      '.agents/plans/2026-11-20-contradict-active.md': '# 活跃全勾\n\nType: plan\nStatus: active\nUpdated: 2026-11-20\n\n- [x] 甲\n- [x] 乙\n',
      '.agents/plans/2026-11-21-ref.md': '# 引用者\n\nType: plan\nStatus: active\nUpdated: 2026-11-21\n\n见 [草稿](./2026-10-01-contradict-draft.md)。\n',
      '.agents/notes/proposed/2026-10-01-stale.md': '# Agent Note: 滞留\n\nStatus: proposed\n',
      '.agents/tasks/2026-11-28-wild.md': '# 野生\n',
      'shadow/a.md': '# a\n', 'shadow/b.md': '# b\n', 'shadow/c.md': '# c\n',
    });
    const h = runNode(CHECKER, ['--health'], dir);
    assert.equal(h.status, 0, h.stderr);
    assert.match(h.stdout, /AGENTS\.md：linked/);
    assert.match(h.stdout, /偏大 >20 KB/);
    assert.match(h.stdout, /占位符残留.*<你的项目>.*GLOSSARY/);
    assert.match(h.stdout, /Status=draft 但已勾 1 项/);
    assert.match(h.stdout, /Status=active 但 2\/2 项已全勾/);
    assert.match(h.stdout, /野生目录.*\.agents\/tasks\//);
    assert.match(h.stdout, /shadow\/\(3\)/);

    const lt = runNode(CHECKER, ['--links-to', '.agents/plans/2026-10-01-contradict-draft.md'], dir);
    assert.equal(lt.status, 0, lt.stderr);
    assert.match(lt.stdout, /入链（1 处）/);
    assert.match(lt.stdout, /2026-11-21-ref\.md:7/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('init 生成器：空仓安装、重跑幂等、--print-merge 极简 3 行引入块、--diff 上游/项目二分', () => {
  const dir = mkTmp('curia-init-');
  try {
    const r1 = runNode(INIT, ['--dir', dir], REPO_ROOT);
    assert.equal(r1.status, 0, r1.stdout + r1.stderr);
    assert.match(r1.stdout, /未接上 0/);

    // 重跑幂等
    const r2 = runNode(INIT, ['--dir', dir], REPO_ROOT);
    assert.equal(r2.status, 0, r2.stdout + r2.stderr);
    assert.match(r2.stdout, /新建 0、已一致 \d+、保留 0/);

    // --print-merge 只输出 3 行极简引入块（不占宿主 AGENTS.md 版面）
    const pm = runNode(INIT, ['--print-merge'], REPO_ROOT);
    assert.equal(pm.status, 0);
    assert.match(pm.stdout, /## 文档管理（Curia）/);
    assert.match(pm.stdout, /\.agents\/README\.md/);
    assert.match(pm.stdout, /write-doc/);
    assert.match(pm.stdout, /write-note/);
    assert.doesNotMatch(pm.stdout, /## 结构速览/);
    assert.doesNotMatch(pm.stdout, /## 桥/);

    // 修改项目自管件 AGENTS.md 与上游件 .agents/README.md 后跑 --diff
    writeFileSync(join(dir, 'AGENTS.md'), '# custom\n');
    writeFileSync(join(dir, '.agents/README.md'), '# modified\n');
    const df = runNode(INIT, ['--diff', '--dir', dir], REPO_ROOT);
    assert.equal(df.status, 0, df.stdout + df.stderr);
    assert.match(df.stdout, /上游规范件.*已变/);
    assert.match(df.stdout, /项目自管件/);
    assert.match(df.stdout, /AGENTS\.md/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('init 桥占用退出 3 与仓外符号链接安全拦截', () => {
  const dir = mkTmp('curia-bridge-');
  const outside = mkTmp('curia-outside-');
  try {
    writeFileSync(join(dir, 'CLAUDE.md'), '# 既有规则\n');
    const r = runNode(INIT, ['--dir', dir], REPO_ROOT);
    assert.equal(r.status, 3);
    assert.match(r.stderr, /CLAUDE\.md/);

    // .agents 指向仓外 → 退出 1 且仓外零写入
    const dir2 = mkTmp('curia-escape-init-');
    symlinkSync(outside, join(dir2, '.agents'));
    const r2 = runNode(INIT, ['--dir', dir2], REPO_ROOT);
    assert.equal(r2.status, 1);
    assert.match(r2.stderr, /解析到目标仓之外/);
    rmSync(dir2, { recursive: true, force: true });
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  }
});

test('规范 README 载有「子目录 AGENTS.md 只能追加约束」规则（压骨架时不得丢）', () => {
  const spec = readFileSync(join(TEMPLATE, '.agents', 'README.md'), 'utf8');
  assert.match(spec, /子目录如需更细规则，放该目录的 `AGENTS\.md`（只能追加约束，不得放宽根文件）。/);
});
