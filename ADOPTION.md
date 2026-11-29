# 采用手册：引用、迁移、升级、卸载

这份文件覆盖一个采用方从进门到离开的全过程。README 讲「这是什么」，这里讲「怎么用、怎么升到 2.7、怎么退出」。**被指派执行安装或升级的 agent 读这一份就够。**

目录：[初次引用](#一初次引用) · [迁移已有文档树](#二迁移已有文档树) · [升级（含 2.2–2.6 → 2.7 完整指南）](#三升级) · [卸载](#四卸载) · [回滚与验收](#五回滚与验收)

## 一、初次引用

动手前先看宿主形态——`init` 的原则是**既有文件一律不覆盖**，所以「退出码 0」不等于「规则装上了」。

```bash
ls -la AGENTS.md CLAUDE.md .claude 2>/dev/null; git status --short
```

宿主有未提交改动时先停下问一句：安装会新增 19 个载荷文件与 3 条桥，混在别人的在飞改动里很难回退。

### 三步

1. **跑生成器**（在包目录之外执行）：

   ```bash
   node <包路径>/bin/init.mjs --dir <目标仓>
   ```

   判据是**退出码 0** 且汇总行**「未接上 0」**；`新建 N` 随宿主形状变，不要逐字对。汇总行里带着本次使用的 `create-curia` 版本——**记进 `AGENTS.md`「本地追加」节**，后续升级要用。

2. **处理冲突**。`init` 会逐条列出「已存在且内容不同」与「未接上」的桥，`下一步` 里给对应命令。三类冲突见下面小节。

3. **验收**：

   ```bash
   ls -l CLAUDE.md .claude/skills .codex/skills   # 三条都在，分别指向 AGENTS.md、../.agents/skills、../.agents/skills
   ls .claude/skills                              # 能列出 write-doc / write-note
   node .agents/tools/check-docs.mjs --strict     # 退出码 0（纯载荷树是「检查 10 篇 / 告警 0 条」）
   node .agents/tools/check-docs.mjs --health     # 退出码 0，核对无占位符残留
   ```

   只看 `readlink` 字符串不够：父级目录本身是指向仓外的符号链接时，链接建到仓外、字符串正确但打不开。第二条 `ls` 就是查这个的。

### 三类冲突

**宿主已有自己的 `AGENTS.md`（最常见）。** `init` 保留它，Curia 通用规则因此不会装入——这是「装了一半」的主要来源。取原文后并入：

```bash
node <包路径>/bin/init.mjs --print-merge   # 只打印，不写盘（含「本地追加」槽位）
```

把打印出的骨架节（`通用规则`、`本地追加`、`桥`、`结构速览`）并进宿主 `AGENTS.md`，项目原有规则收进 `## 本地追加` 或保留在原位。**严禁整份覆盖**；把「结构速览」里的 `<你的项目>` 换成真实项目名，再跑 `--health` 确认无占位符残留。

**宿主已有真实文件 `CLAUDE.md`（不是符号链接）。** 桥的语义是「`CLAUDE.md` 成为 `AGENTS.md` 的指针」，指针不藏内容。**先并入、再移走、再重跑**——顺序反了，只写在 `CLAUDE.md` 里的老规则就丢了：

```bash
# 1. 读 CLAUDE.md，把它独有的规则并入 AGENTS.md「本地追加」节
# 2. 备份移走（不是删除）
mv CLAUDE.md CLAUDE.md.pre-curia
# 3. 重跑，桥这步会补上
node <包路径>/bin/init.mjs --dir <目标仓>
```

不要在有文件占位时直接敲 `ln -s AGENTS.md CLAUDE.md`：路径已是文件时它失败；已是目录时它会在目录里建出同名子链接、退出码 0、桥却没接上——静默假成功。

**`.claude/skills` 或 `.codex/skills` 被真实目录占用。** 把要保留的技能迁进 `.agents/skills/`，备份移走占用路径，重跑 `init`。若宿主根上的 `.claude` 或 `.codex` 本身指向仓外（dotfiles 共享配置），相对目标必然悬空，`init` 会判「未接上」并说明父级解析到了哪里，且不在仓外写任何东西。

## 二、迁移已有文档树

宿主已经有自己的文档树时，**不要做「大迁移」**。规范给的是只读纳管：先把新东西装进来，存量原样放着，靠日后的实质修改自然收敛。

### 四步

1. **扫现状**（只读，先量再动）：

   ```bash
   find . -name '*.md' -not -path './.git/*' -not -path './node_modules/*' | wc -l
   rg -l '^Type: ' --glob '*.md' | wc -l
   ls docs .agents README.md AGENTS.md 2>/dev/null
   ```

2. **登记纳管面**。默认两根是 `.agents/` 与 `docs/`；既有目录要么并入这两根，要么在宿主 `AGENTS.md`「本地追加」里写一行「登记根：`<你的目录>`」——纯文本，不建注册表文件。

3. **规则不回溯**。不为合规批量补头块、改格式、修链接；存量文档在**下次被实质修改时**自然补齐。检查器在存量树上首扫会很红，这是预期的：用**报告模式**巡检，不要拿 `--strict` 当闸门。

4. **收敛噪音**。两条路：`--exclude <目录>` 从扫描面减去，或在批量语料目录里放一个空标记文件 `.agents-raw` 整目录豁免。

```bash
# 存量巡检：报告模式，只列问题不失败
node .agents/tools/check-docs.mjs --exclude legacy-docs
# 闸门只挂默认面（.agents/ + docs/），不要指向存量根
node .agents/tools/check-docs.mjs --strict
```

### 四条别踩的线

- **被机器消费的文件不动**：被脚本、构建或清单按路径引用的文件，要引用就用链接，不改名不搬家。
- **存量设计规范不批量转 `standard`**：已有的设计文档先按 `docs/` 自由知识纳管；确需「现行第几版」的，下次实质修改时由人手工补 `Type: standard`、`Status:`、`Updated:`、`Version:`。
- **独立的人读运维手册放 `docs/`**：不要把不含 `SKILL.md` 的纯手册硬塞进 `.agents/skills/`，避免经软链污染 CLI 技能目录。
- **日常退役靠原地翻态，不强推批量归档**：任务做完把 `plan` 翻 `done`，过时调研翻 `historical`，被替代翻 `superseded` 并补 `Superseded-by:`；需要搬家或改入链前先跑 `node .agents/tools/check-docs.mjs --links-to <文件>`。

### 告警积压：先报告，后开闸

1. **先报告**：用默认报告模式跑，看汇总行的组 0–3 计数。
2. **按组清**：先修组 1（头块与生命周期）与组 2（家与命名）；组 2 若涉及改名或移动，最后再修组 3（链接）。
3. **再开闸**：默认面清零后，才把 `--strict` 挂成提交闸门。

## 三、升级

本包没有 `upgrade` 子命令（fork-and-own：生成后文档树归你）。升级靠**只读比对 → 仅更新上游规范件 → 无损合并项目自管件 → 体检验收**。

### 升级前先问一句：这个仓该不该升？

**不是所有仓库都需要追更。** 按以下原则判断，避免把研发预算耗在无收益的追更上：

- **建议立即升到 2.7**：停留在 2.2 / 2.3 / 2.4 的活跃仓库；被 2.6 `Superseded-by → done` 误报卡住升级的仓库；曾为 `--suggest-standards` 误报或 monorepo 跨根误跑打过本地补丁的仓库；需要 2.7 `--health` 腐烂雷达与 `--links-to` 的高频仓库。
- **可以不升（保持现状）**：尚无业务代码的早期调研仓、已冻结的归档仓、或当前版本运转良好且用不到 2.7 新能力的低频仓。

### 两条保命铁律（升级前必读）

1. **严禁整份覆盖「项目自管件」**：`AGENTS.md`、`docs/README.md`、`.agents/GLOSSARY.md`（如有）属于项目自己的资产。`init --diff` 会把差异分成【上游规范件已变】与【项目自管件有变】两栏——**只能对项目自管件做手工局部合并，绝不 `cp` 整份覆盖**，否则会直接抹掉项目安全红线与领域术语。
2. **不要为了追求「与上游 1:1 零差异」把项目规则藏进子目录又忘留指针**：2.7 模板自带 `## 本地追加（项目自定，不随上游）` 槽位，且 `--health` 已承认 `linked` 态（根 `AGENTS.md` 指向 `.agents/README.md` 即可，不再强逼凑字面 H2 三节）。

### 升级到 Curia 2.7 完整步骤（6 步 SOP，Agent 可直接照做）

#### Step 0：检查现场与基线

```bash
git status --short                              # 确认工作树干净，不夹带并行会话未提交改动
head -n 3 .agents/README.md                     # 看当前规范版本（2.2 / 2.3 / 2.4 / 2.5 / 2.6）
shasum -a 256 .agents/tools/check-docs.mjs      # 核对检查器是否曾本地改过
```

已知上游检查器 sha256 前 8 位参考：2.2.x `7cb8af4c`（382 行）、2.3.x `3c882272`（500 行）、2.4.0 `cd5dd4c5`（564 行）、2.4.1 `bd5a47b8`（570 行）、2.5.0 `f523db58`（774 行）、2.6.0 `19db3342`（879 行）、2.7.0 `173555f6`（891 行）。若当前哈希不在上表，先记下本地补丁的用途（例如屏蔽 `--suggest-standards` 误报或防 monorepo 跨根误跑），下面 Step 2 核对是否可直接撤除。

#### Step 1：只读比对差异

```bash
node <Curia-2.7路径>/bin/init.mjs --diff --dir <目标仓>
```

只读不写盘，输出明确分成三块：

- **【上游规范件已变】**：`.agents/README.md`、`.agents/tools/check-docs.mjs`、`.agents/skills/{write-doc,write-note}/SKILL.md`、各家 `README.md` 与 `.agents/notes/AGENTS.md`。
- **【项目自管件有变】**：`AGENTS.md`、`docs/README.md`（预期与上游不同，切勿整份覆盖）。
- **【未安装】**：新版有、你仓里没有的条目（重跑 `init` 可安全补齐，永不覆盖既有文件）。

#### Step 2：更新「上游规范件」

逐件把需要采纳的上游规范件从 `<Curia-2.7路径>/template/` 拷入目标仓（注意：若本仓曾对 `.agents/README.md` 或某个技能做过有意定制，用 `diff -u` 逐行合并，不直接覆盖）：

```bash
# 示例：检查器与规范均为原版未改时，直接更新上游规范件
cp <Curia-2.7路径>/template/.agents/tools/check-docs.mjs .agents/tools/check-docs.mjs
cp <Curia-2.7路径>/template/.agents/README.md .agents/README.md
cp <Curia-2.7路径>/template/.agents/skills/write-doc/SKILL.md .agents/skills/write-doc/SKILL.md
cp <Curia-2.7路径>/template/.agents/skills/write-note/SKILL.md .agents/skills/write-note/SKILL.md
# 各家说明按需同步（先 diff -u 确认未夹带项目手工清单）
for f in plans/README.md research/README.md notes/README.md notes/AGENTS.md skills/README.md archive/README.md; do
  cp "<Curia-2.7路径>/template/.agents/$f" ".agents/$f"
done
```

三件顺手清理项：

1. **撤除已被 2.7 原生解决的本地补丁**：若此前只为屏蔽 `--suggest-standards` 归档误报或防止 monorepo 外层根错跑子包脚本而改过 `check-docs.mjs`（含配套测试夹具），现在可直接换回原版 `check-docs.mjs` 并删掉那些补丁与夹具；若仍有其他项目专属补丁，按「本地补丁检查器」节重新贴进标记块。
2. **清理旧版 `prose-standard` 技能（可选）**：2.7 已将其核心要点并入 `write-doc` 与规范正文，可执行 `rm -rf .agents/skills/prose-standard`（保留也不报错）。
3. **保留你的 `.agents/GLOSSARY.md`（如有）**：2.7 已将术语表移出上游必选载荷，它现在是 100% 项目自有文件，**不要删，也不要用模板覆盖**。

#### Step 3：无损更新 `AGENTS.md` 与 `docs/README.md`（项目自管件）

```bash
node <Curia-2.7路径>/bin/init.mjs --print-merge   # 只读打印 2.7 骨架（含「本地追加」节）
```

手工比对并入，切勿整份覆盖：

1. **保留全部项目自有规则、安全红线、环境与部署指针**，统一收进 `## 本地追加（项目自定，不随上游）` 节；如果项目原本已将规则拆入独立规则目录，只要根 `AGENTS.md` 保留指向 `.agents/README.md` 的链接，`--health` 即判 `linked` 通过，不必强凑三节。
2. **更新通用规则表述**：同步 2.7 的 8 条通用规则（热路径点名 `write-doc` / `write-note`、规则 3 务实口径、原地翻态优先、反千字巨行与易变计数双写、去掉旧版 `--suggest-standards` 与 `--selftest` 提及）；若项目需要并行会话 Git 纪律，留在 `## 本地追加` 中。
3. **检查 `AGENTS.md` 体量与占位符**：把 `<你的项目>` 换成真实项目名；若 `AGENTS.md` 已超过 20 KB（把历史流水账堆在根文件里），顺手把历史段下沉到 `notes/` 只留指针，建议控制在 15 KB 以内。
4. **登记版本**：在 `## 本地追加` 记一行 `Curia 基线：create-curia 2.7.0`。
5. **核对三条桥**：`ls -l CLAUDE.md .claude/skills .codex/skills && ls .claude/skills`（确认三桥都打得开，且至少能列出 `write-doc`、`write-note`）。

#### Step 4：按起点版本查差异与处置表

| 你的起点版本 | 升级到 2.7 的专属注意项 |
|---|---|
| **2.2 → 2.7** | 跳过 2.3–2.6 历史包袱一步到位。① 新增 `Superseded-by` 取代链终点校验（2.7 已放行 `plan`/`proposal` 的 `done` 终点，不再误杀已完成替代计划）与组 3「活跃文档引用已取代旧文」检查（已完结 `done`/`historical` 历史文档豁免）；② 新增跨仓爬升链接与总规格错指子目录 `README.md` 守卫；③ `docs/` 可按需使用 `Type: standard` + `Version:`；④ 清理脚本/CI 中不再需要的历史 `--exclude` 或旧路径。 |
| **2.3 / 2.4 → 2.7** | 平滑升级，0 存量文档破坏。① monorepo 子包自带「外层根错跑子包脚本退出 2」守卫，可撤除同类本地补丁；② 显式扫单文件（如 `README.md`）不再往 stderr 吐噪音；③ 独立人读运维手册今后推荐放 `docs/`（既有 `skills/*/RUNBOOK.md` 仍完全兼容）；④ 补齐 `AGENTS.md` 的 `## 本地追加` 槽位。 |
| **2.5 → 2.7** | ① **`--suggest-standards` 已移除**：搜一遍本仓 CI、`package.json`、`Makefile`、钩子与 `AGENTS.md` / `docs/README.md`，删掉 `--suggest-standards` 调用；为屏蔽其误报打的本地补丁与夹具可直接撤除。② `--health` 升级为 4 项只读腐烂雷达（不再因 `GLOSSARY.md` 或分拆规则报焦虑型缺项/`partial`）；③ 新增 `--links-to <文件>`；④ 补齐 `AGENTS.md` 的 `## 本地追加` 槽位。 |
| **2.6 → 2.7** | ① **`--selftest` 已迁回 Curia 母仓 `test/check-docs.test.mjs`**：搜一遍 CI、测试套件与脚本，移除对 `.agents/tools/check-docs.mjs --selftest` 的调用。② **组 1 节级双戳校验已移出默认检查器**：既有 `design.md` 里的 `> Verified:` / `> Quality reviewed:` 行完全合法不报错；若项目仍需强校验工作流双戳，将断言迁入项目自有测试或 CI。③ `AGENTS.md` 的 `## 本地追加` 保留不变；如装了暂存区对拍档钩子，可参考 2.7 规范改用仅导出 `.agents docs` 的轻量写法。 |

快速全仓检索旧参数残留（2.5 / 2.6 升 2.7 必跑）：

```bash
rg -n --hidden -g '!.git/**' -g '!node_modules/**' 'suggest-standards|--selftest' .
```

#### Step 5：跑严格校验与 2.7 新版体检

```bash
# 1. 严格检查（必须退码 0）
node .agents/tools/check-docs.mjs --strict

# 2. 只读体检（退出码 0，打破「0 告警假健康」）
node .agents/tools/check-docs.mjs --health
```

遇到新告警怎么修（都是实测真坑，几分钟清完）：

- **组 3「相对链接逃出工作区根」**：旧版假绿的 `../../../兄弟仓/...` 跨仓链接——改成行内代码（`` `../兄弟仓/...` ``）或外部 URL。
- **组 3「锚文本指代总规格但解析到子目录 README.md」**：链接少写了一层 `../`——补足 `../` 指向 `.agents/README.md`。
- **组 3「引用了已被取代的文档」**：跑 `node .agents/tools/check-docs.mjs --links-to <旧文件>` 看清全仓入链，把活跃计划/规格里的引用改指新版本；若引用方自身已是做完的历史计划，将其 `Status:` 原地翻为 `done` 即可自动豁免。
- **`--health` 提示状态矛盾或占位符残留**：顺手把已全勾的 `active` 计划翻 `done`、把含 `[x]` 的 `draft` 计划翻 `active`、清掉 `<你的项目>` 或 `GLOSSARY.md` 占位词。**不要为了体检数字批量搬进 `archive/`**——原地翻状态即可。

#### Step 6：收尾与提交

```bash
node <Curia-2.7路径>/bin/init.mjs --diff --dir .   # 复核：上游规范件已变应为 0（有意定制者除外），项目自管件差异属预期
git status --short                                 # 精确核对改动路径
```

**无宿主业务规则变动的常规 Curia 升级免写冗长业务决策笔记**，直接精确暂存改动文件提交即可；若顺手修复了历史计划状态、删掉了本地补丁或调整了钩子，在 commit message 里写清即可。

### 体检：`--health`

`--health` 只读、不改文件、不读 git，正常一律退出 0；根锚点缺失、跨子包错根调用、用法或内部错误才退出 2。它输出：

- 规范题头、检查器版本/sha256/行数、上游载荷齐全度（`10/10`，不含项目自管件）；
- 三条桥状态：`symlink-ok`（接通）、`real-file-pointer`（可用，建议登记）、`missing` / `symlink-broken` / `symlink-other` / `real-file` / `real-dir`（应修）；
- `AGENTS.md` 状态（`merged` / `linked` / `partial` / `not-merged`）及体量（KB、最长单行，超过 20 KB 或 1,500 字软提醒）与模板占位符残留检测；
- 生命周期脉搏（`plans/` 状态分布、超 30 天未动 `draft`/`active`、`notes/proposed/` 超 14 天滞留，以及 3 类零误报状态矛盾）；
- `.agents/` 野生子目录、`docs/` 概况、根 `README.md` 偏大提醒与两根外 `.md` 目录轮廓。

### 本地补丁检查器

检查器归你（fork-and-own），允许本地改，但先确认 2.7 原版是否已原生解决你的需求。确需保留本地补丁时：

1. **先记基线**：跑 `--health`，把「检查器：Curia 2.7，sha256 前 8 位」记进 `AGENTS.md`「本地追加」。
2. **改在标记块里**：本地改动包进 `/* === local patch: <名字> === */` 与 `/* === end local patch === */`，块外保持上游原样。
3. **升级不覆盖**：把新版上游改动并进标记块外，再跑 `--strict` 与 `--health` 复核；如需回归测试检查器自身，可直接从 Curia 母仓取 `test/check-docs.test.mjs` 运行。

## 四、卸载

卸载的关键判断：**`.agents/` 与 `docs/` 里装的是你自己的文档，不是本包的资产。** 所以卸载是「拆掉机制、保住文档」，不是 `rm -rf .agents`。

### 五步

1. **拆桥**（删链接不删目标）：

   ```bash
   rm -f CLAUDE.md .claude/skills .codex/skills
   rmdir .claude .codex 2>/dev/null || true
   ```

2. **从宿主 `AGENTS.md` 摘掉并入的 Curia 骨架节**（`通用规则`、`桥`、`结构速览`）；`## 本地追加` 及宿主原有规则保留。

3. **删本包的机器件**（都是可再生的）：

   ```bash
   rm -f .agents/tools/check-docs.mjs
   rm -rf .agents/skills/write-doc .agents/skills/write-note .agents/skills/prose-standard
   ```

4. **决定文档去留**：
   - `.agents/plans/`、`research/`、`notes/`、`archive/` 与 `docs/` 里的文件是你们写的，纯 Markdown，卸载后照常可读。
   - 五个家目录的 `README.md` / `AGENTS.md` 与 `docs/README.md` 可按需删除或保留。
   - 头块（`Type:` / `Status:` / `Updated:` / `Version:`）只是几行文本，不影响任何工具。

5. **收尾**：

   ```bash
   rm -f .git/hooks/pre-commit     # 若当初装了提交拦截
   git status --short              # 确认没有悬空链接与被误删的文档
   ```

## 五、回滚与验收

安装与升级都只做两件事：更新或新增文件、维护三条符号链接。被移走的旧 `CLAUDE.md` 留在 `.pre-curia` 后缀上，改名即可还原。

任何一步做完都用四条验收收尾：**退出码 0 且「未接上 0」**、**三条桥都打得开**、**`check-docs --strict` 退出码 0**、**`check-docs --health` 无模板占位符残留**。
