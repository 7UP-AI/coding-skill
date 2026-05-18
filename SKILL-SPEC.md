# 企业级 Skills 规范

本规范为企业级 Agent Skill 的编写与治理规范，适用于企业/组织内统一 skill 的编写、发布、安装与更新。便于 Agent 发现与执行、多团队协作与检索；与通用 Agent-Skill 标准的符合性见**第 1 节**。

**企业级要求**：

- **统一仓库**：企业内 skills 集中存放在统一仓库（如本仓库），便于版本管理与审计。
- **统一安装与更新**：业务项目与用户级安装须使用 `npx skills add` / `npx skills update`，保证 skill 可同步更新，禁止直接复制文件。
- **可追溯**：通过 `name`、`description`、`meta`（tags、install、trigger、prereq）明确适用范围与前置条件，便于检索与合规。
- **精简可维护**：主文档须精简（建议 ≤500 行），细节外链；只写 Agent 必需内容，利于长期维护与演进。
- **与平台无关**：不绑定具体 Agent 平台或客户端，可在多环境中复用。

必填项与目录/正文结构遵循该标准；选填的 `meta` 为企业扩展，不破坏标准解析。

---

## 1. 符合 Agent-Skill 标准（下称「该标准」）

企业内所有 skill 须遵循通用 **Agent-Skill 标准**（通用格式，与具体平台无关）。具体要求见第 2、5、6 节。

---

## 2. 元数据（Frontmatter）

每个 `SKILL.md` 必须在文件顶部包含 YAML frontmatter。**必填**的 `name`、`description` 放在顶层（与 Agent-Skill 规范一致）；**选填**的适用性信息（标签、建议安装级别、适用范围等）**建议统一放在 `meta` 对象中**，便于区分与解析。

### 2.1 必填字段

| 字段 | 要求 | 用途 |
|------|------|------|
| `name` | 小写字母、数字、短横线，建议 ≤64 字符 | 唯一标识，用于安装与引用 |
| `description` | 非空，建议 ≤1024 字符 | Agent 据此判断是否启用该 skill；需包含「做什么」和「何时用」 |

**description 写法建议**（第三人称、带触发场景）：

- ✅ 好：`根据 Conventional Commits 自动生成或更新 CHANGELOG，用于发布前整理变更、打 tag 前统一记录。包含可执行脚本，支持 dry-run、指定版本与起始 ref。`
- ❌ 差：`帮助用户写 CHANGELOG`（过泛、无触发场景）

### 2.2 选填字段：放在 meta 中（企业扩展）

与「是否适合、装在哪、何时触发」相关的信息，**建议统一放在 frontmatter 的 `meta` 对象中**，与必填的 `name`、`description` 区分，便于解析、展示与企业内审计。

| 写法 | 说明 |
|------|------|
| **meta** | 对象；其下可包含 tags、install、audience、trigger、prereq 等，见第 3、4 节 |

**推荐结构**（适用性信息归入 meta）：

```yaml
---
name: my-skill
description: 一句话描述，含何时使用。
meta:
  tags: [frontend, vue3, js]
  install: global
  audience: team
  trigger: 写 Vue3 组件、按项目规范
  prereq: [Node.js]
---
```

兼容：若已有顶层 `tags` / `scope`，可保留；新 skill 建议采用 `meta` 写法。

---

## 3. 标签（tags）

### 3.1 用途

- 分类：按类型、阶段、领域等筛选 skill
- 检索：在文档或工具中按标签过滤
- 发现：新人或 Agent 通过标签快速理解 skill 归属

### 3.2 精准匹配：用户级别有多 skill 时

当用户安装了大量 skill（尤其是全局/用户级别）时，Agent 依赖 **description** 与 **tags** 做匹配：用户意图或当前项目技术栈与某 skill 的 tags/description 越一致，该 skill 越容易被选中。因此：

- **tags 要具体**：尽量带上技术栈、框架、语言、版本等，便于与「当前项目是 Vue3」「用户提到 Node 脚本」等上下文匹配。
- **description 要含触发词**：把用户可能说的话、技术关键词写进 description，利于精准触发。

示例：用户说「按我们 Vue3 项目的规范写个组件」，若某 skill 的 tags 含 `vue3`、`frontend`，description 含「Vue3 组件规范」，则更容易被选中；若 tags 只有 `vue`，与仅写「Vue 组件」的 skill 可能同时命中，匹配就不够精准。

### 3.3 格式

- **建议放在 `meta.tags`**（frontmatter 的 `meta` 对象下），与其它适用性信息集中
- 格式：YAML 数组；英文小写、单词间用短横线，如 `release`、`vue3`、`nodejs`；企业/团队可约定中文标签（如 `前端开发`、`Vue`、`Nodejs`），与用户/项目表述一致即可

示例（meta 中）：

```yaml
---
name: release-changelog
description: 根据 Conventional Commits 自动生成或更新 CHANGELOG…
meta:
  tags:
    - release
    - changelog
    - conventional-commits
    - nodejs
---
```

### 3.4 推荐标签体系（可选）

企业/团队可统一部分标签，便于检索、精准匹配与治理；以下为建议，非强制。

| 维度 | 示例标签 | 说明 |
|------|----------|------|
| **技术领域** | `前端开发` / `frontend` / `backend` / `infra` / `docs` | 大方向，便于按领域筛 |
| **语言/运行时** | `js` / `ts` / `nodejs` / `python` | 与项目技术栈对应 |
| **框架/库** | `vue` / `vue2` / `vue3` / `react` / `react-native` | 版本可单列，便于「只用在 Vue3 项目」的 skill 精准匹配 |
| **阶段** | `plan` / `impl` / `review` / `release` | 在开发流程中的阶段 |

**示例组合**（便于多 skill 时精准匹配）：

- Vue3 组件规范：`tags: [frontend, vue, vue3, js]`
- Vue2 迁移指南：`tags: [frontend, vue, vue2, vue3, migration]`
- Node 脚本/CLI：`tags: [nodejs, script, cli]`
- 发版/CHANGELOG：`tags: [release, changelog, script]`

同一 skill 可有多个标签，尽量覆盖「用户会怎么说、当前项目用什么技术」。

---

## 4. 适用范围（建议放在 meta 中）

### 4.1 含义

「适用范围」说明该 skill 在什么产品、什么对象、什么场景下使用，便于人与 Agent 判断是否适用当前上下文。**建议将这些字段统一写在 frontmatter 的 `meta` 对象中**，与 tags 一起构成「适用性 meta 信息」。

### 4.2 建议的 meta 字段（选填）

在 frontmatter 的 **`meta`** 对象下书写，以下字段均为可选：

| 字段 | 类型 | 说明 | 示例 |
|------|------|------|------|
| **install** | 字符串 | **建议安装级别**：用户/全局装还是项目装，便于精准生效 | `global`（用户级别）/ `project`（项目级别） |
| **audience** | 字符串 | 适用对象 | `team`（团队共用）/ `personal`（个人） |
| **trigger** | 字符串 | 简短触发场景摘要，与 description 和「何时使用」一致 | `发版前整理变更、更新 CHANGELOG` |
| **prereq** | 字符串或数组 | 前置条件摘要 | `Node.js` / `Git 仓库根目录` |

#### 建议安装级别（meta.install）

| 值 | 含义 | 典型场景 |
|----|------|----------|
| **global** | 建议安装在用户/全局级别（路径因各平台而异，如用户级 skills 目录） | 通用流程（CHANGELOG、commit 规范）、与具体仓库无关的 skill；用户多项目共用 |
| **project** | 建议安装在项目级别（如项目内 `skills/` 或各平台约定的项目级目录） | 强绑定当前项目：技术栈（如 Vue3）、项目约定、私有脚本；仅在本仓库生效 |

**哪些 skill 建议用户级别（全局）、哪些建议项目级别？**

| 建议级别 | 典型场景 | 示例 |
|----------|----------|------|
| **global（用户/全局）** | 与具体仓库无关、多项目共用的通用流程 | CHANGELOG 生成、commit 规范、PR/代码审查流程、文档模板、通用 CLI 脚本 |
| **project（项目）** | 强绑定当前仓库：技术栈、目录结构、团队约定 | Vue3/React 项目组件规范、本仓库专用脚本、项目内 naming/目录约定、私有部署/构建流程 |

判断简则：**「换一个仓库还能用吗？」** 能 → 倾向 `global`；不能或需随仓库一起版本管理 → 倾向 `project`。

#### 安装规范：业务项目下使用 npx skills

在**业务项目**下安装 skills 时，**应使用 `npx skills`**（如 `npx skills add <org>/coding-skills`），以保证项目中的 skill 可**同步更新**：

- **安装**：在项目根目录执行 `npx skills add <repo>`，由 npx skills 写入项目级 skills 目录并记录来源。
- **更新**：后续在项目根目录执行 `npx skills update` 即可拉取仓库最新 skill，无需手动替换文件。
- **避免**：不要直接复制 skill 目录或文件到项目内，否则无法通过 `npx skills update` 统一更新。

用户级别（全局）安装同理，使用 `npx skills add` 后可通过 `npx skills update` 更新。详见仓库根目录 `README.md`。

本规范与具体 Agent 平台或客户端无关，不规定 `platform` 字段。标注后，文档与安装说明可写「建议全局安装」或「建议仅在本项目安装」，用户在有多 skill 时也可优先在对应级别查找。

### 4.3 示例（适用性信息均在 meta 中）

```yaml
---
name: release-changelog
description: 根据 Conventional Commits 自动生成或更新 CHANGELOG…
meta:
  tags:
    - release
    - changelog
    - script
    - nodejs
  install: global
  audience: team
  trigger: 发版前整理变更、更新 CHANGELOG、打 tag 前写版本说明
  prereq: [Node.js, Git 仓库根目录]
---
```

Vue3 项目专用 skill 示例（建议项目级别安装、tags 精准到 vue3）：

```yaml
---
name: vue3-component-guide
description: 按团队 Vue3 项目规范编写组件与组合式 API。在用户说「写个 Vue3 组件」「按我们 Vue 规范」时使用。
meta:
  tags:
    - frontend
    - vue
    - vue3
    - js
  install: project
  audience: team
  trigger: Vue3 组件、组合式 API、项目组件规范
  prereq: Vue3 项目
---
```

### 4.4 适用范围在正文中的体现

- **何时使用**：与 `meta.trigger` 及 `description` 中的「何时用」一致，可更细化。
- **前置条件**：若有，在正文中单独写「前置条件」小节，与 `meta.prereq` 对应。

---

## 5. 正文结构

SKILL.md 正文建议包含以下区块（顺序可微调）。**须精简**：简短说明一两句即可；列表优于长段；细节外链。

| 区块 | 必填 | 说明 |
|------|------|------|
| 一级标题 | 是 | 与技能名称一致或可读全称 |
| 简短说明 | 是 | 一两句话说明用途，不展开 |
| **何时使用** | 是 | 列表，用户意图或场景，供 Agent 匹配 |
| **使用方式** | 是 | 步骤、命令、参数，能表格式则用表 |
| **示例** | 建议 | 具体命令或对话示例，简短 |
| **注意事项** | 建议 | 环境依赖、约定、限制，列表 |
| 维护/更新 | 可选 | 如何更新、脚本位置，一句即可 |

若含可执行脚本，在「使用方式」中只写路径、常用命令与选项表，不赘述。

---

## 6. 目录与存放

- 企业内 skill 集中放在统一仓库 **`skills/`** 下。
- 每个 skill 一个子目录：`skills/<skill-name>/`，与 frontmatter 中的 `name` 一致（如 `release-changelog`）。
- 目录内至少包含 **`SKILL.md`**；可选：
  - `scripts/`：可执行脚本
  - `reference.md`、`examples.md` 等：细节与示例，在 SKILL.md 中通过链接引用

示例：

```
skills/
├── example-coding-skill/
│   └── SKILL.md
├── release-changelog/
│   ├── SKILL.md
│   └── scripts/
│       └── update-changelog.mjs
└── my-skill/
    ├── SKILL.md
    └── reference.md
```

---

## 7. 校验清单

新增或修改 skill 时，建议自检：

- [ ] frontmatter 含 **name**、**description**
- [ ] description 为第三人称，且包含「做什么」与「何时使用」的表述
- [ ] 若使用 **meta**：适用性信息（tags、install、audience、trigger、prereq 等）建议统一放在 **meta** 对象中
- [ ] 若使用 **meta.tags**：为数组（英文小写+短横线，或团队约定的中文）；多 skill 场景下尽量包含技术栈/框架/版本（如 vue3、nodejs）以利精准匹配
- [ ] 若使用 **meta.install**：与文档中「建议安装级别」一致；与正文「何时使用」「前置条件」一致
- [ ] 正文含 **何时使用**、**使用方式**，建议含示例与注意事项
- [ ] **精简**：SKILL.md 建议 ≤500 行，只写必需内容，细节外链；description 与正文不啰嗦
- [ ] 目录名与 `name` 一致，且仅使用小写与短横线

---

## 8. 参考

- 本仓库示例 skill：`skills/example-coding-skill/SKILL.md`
- 带脚本的示例：`skills/release-changelog/SKILL.md`
- 安装与使用：见仓库根目录 `README.md`

---

**企业级 Skills 规范**：统一仓库、统一安装与更新（npx skills）、可追溯（meta）、精简可维护、与平台无关。
