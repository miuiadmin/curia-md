# Curia — 智能体工作区规则

本项目由 Curia 管理：过程与过程产物文档收在 `.agents/`，外部事实、独立运维手册、现行标准与知识收在 `docs/`。

**放东西之前先读总规格：[`.agents/README.md`](./.agents/README.md)。**

## 通用规则

1. 一事实一归属：同一条事实只有一个家；别处引用用相对链接，不复制、不双写。易变实测计数（LOC、测试条数、文档篇数）只留单点证据或现场命令，不手抄进多篇文档。
2. 先定家再落笔（新建或大改文档时调用 `write-doc` 技能）：核心 4+1 起步——没做的进 `plans/`（`spec` / `plan`）、做完的进 `research/`（`survey` / `evidence`）、为什么进 `notes/`、Agent 技能进 `skills/`、外部事实与独立人读运维手册进 `docs/`（需「现行第几版」的标准加 `Type: standard` 与 `Version:`）。模块总体设计可选用 `plans/<模块>/design.md`（`Type: spec` + `Version:`）。
3. 非平凡变更写决策笔记（准备提交涉及架构、契约、行为、安全或流程改动前调用 `write-note` 技能）：同次任务或 PR 内新增或更新一篇 `notes/` 笔记（允许 `code` + `docs` 成对提交；连续重构冲刺可在收口节点合并落 1 篇汇总笔记；纯 lint 与无规则变动的常规工具升级免写）；写前先搜（含 `rejected/`）。
4. 永不删除，原地翻态优先：过时文档优先原地翻状态（`done` / `historical` / `superseded`）退出活跃面；翻 `superseded` 时同批补 `Superseded-by:` 指到替代者，用 `check-docs.mjs --links-to <文件>` 查入链并改指现行引用；物理搬进 `archive/` 为可选冷整理，需走归档四步。
5. 引用一律相对 Markdown 链接，目标必须存在且不得逃出本仓根（跨仓用行内代码或 URL）；禁全局 `INDEX.md`，检索用全文检索工具（`rg` 或等价）。
6. 写作格式：只写当前状态；段落短小，长清单用列表，禁拼千字单行墙；时间序列快照（发版记录、波次实测）独立落档、不覆写旧日期文件也不互串 `Superseded-by` 链；中英空格、中文全角标点、禁 emoji。
7. 改动文档后跑检查：`node .agents/tools/check-docs.mjs`（读工作树，不读 git）；体检（载荷、桥、体积与占位符、僵尸计划与影子目录）用 `--health`、查全仓入链用 `--links-to <文件>`——两者只读、正常退出 0；提交把关用 `--strict`，可自挂钩子，装不装钩子归项目自定。
8. 用前先解析状态：检索命中不等于现行——把一份文档当依据前先看头块：`Type:` 文档按 `Status:` 解析，`superseded` 沿 `Superseded-by:` 追到终点再读，`historical` 仅作历史参考，`Archived:` 为冷历史；笔记若带 `Superseded-by:` 同样沿链追新；无 `Type:` 的 `docs/` 自由知识当前文件即真相。

## 本地追加（项目自定，不随上游）

本项目自己的冷启动红线、并行会话 Git 纪律与唯一现行主计划指针放这里（只能追加约束，不得放宽上文；保持精简，建议整份 `AGENTS.md` 控制在 15 KB 以内，细节下沉到子目录文档并留链接）。上游升级比对时，本文件属项目自管件，绝不整份覆盖。

## 桥

`CLAUDE.md`、`.claude/skills`、`.codex/skills` 是指向 `AGENTS.md` / `.agents/skills/` 的符号链接（不是副本）；Claude Code、Codex 等 CLI 从这些入口读取本规则与技能。桥缺失时（被占用的路径先备份移开再重建），命令是：

```bash
mkdir -p .claude .codex
ln -s AGENTS.md CLAUDE.md
ln -s ../.agents/skills .claude/skills
ln -s ../.agents/skills .codex/skills
```

## 结构速览

```text
<你的项目>/
├── AGENTS.md           # 本文件（项目自管）；CLAUDE.md 是其符号链接
├── .agents/            # 过程与过程产物（规范全文见其 README）
│   ├── plans/          # 没做的（spec / plan / proposal）
│   ├── research/       # 做完的（survey / evidence / postmortem / reference）
│   ├── notes/          # 为什么（决策笔记，支持可选 Superseded-by）
│   ├── skills/         # Agent 技能（SKILL.md）
│   ├── archive/        # 可选冷归档（封存，永不删除）
│   └── tools/          # check-docs.mjs（轻量只读自检）
└── docs/               # 外部事实、独立运维手册、现行标准与知识
```

子目录如需更细规则，放该目录的 `AGENTS.md`（只能追加约束，不得放宽本文件）。
