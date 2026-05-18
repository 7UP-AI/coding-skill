# coding-skills

团队共用的 Coding Skills 仓库，用于存放与代码开发、工程规范、协作流程相关的 Agent Skills。

## 前置要求

- 已安装 Node.js
- 可执行 `npx skills` 命令

## 安装

**安装规范**：业务项目下安装 skills **须使用 `npx skills`**，以便通过 `npx skills update` 同步更新，避免直接复制文件导致无法统一更新。

### 快速安装（推荐）

在**项目根目录**或用户目录下执行：

```bash
npx skills add <your-org>/coding-skills
```

将 `<your-org>` 替换为你的 GitHub 组织或用户名。若仓库在本地或私有源，可使用本地路径或完整 git 地址：

```bash
# 本地路径（与 skills 同级时）
npx skills add ../coding-skills

# GitHub
npx skills add owner/coding-skills
```

安装后，在项目根目录执行 `npx skills update` 即可拉取本仓库最新 skill。

### 插件市场（可选）

如果使用的 Agent 客户端支持插件市场或 skill marketplace，可按该客户端的文档添加本仓库地址。例如：

```
<marketplace-add-command> <your-org>/coding-skills
```

然后在客户端的插件或 skill 列表中选择需要的 skill。

## 已有 Skills

| Skill | 说明 |
|-------|------|
| **example-coding-skill** | 示例模板，演示团队 skill 的写法与结构，可复制作为新 skill 的起点。 |
| **cf-agent-tools** | 将 mcp-confluence 的 CF/Confluence 文档能力沉淀为通用 Agent skill，支持 MCP 配置指引、本地凭证规则、搜索/读取/按标题查询/列空间/CQL，以及带确认保护的创建、复制、更新页面流程。 |
| **release-changelog** | 根据 Conventional Commits 自动生成或更新 CHANGELOG，用于发版前整理变更、打 tag 前统一记录。含可执行脚本，支持 dry-run、指定版本与起始 ref。 |

## 目录结构

```
coding-skills/
├── skills/                    # 所有 skill 的根目录
│   ├── example-coding-skill/  # 示例 skill
│   │   └── SKILL.md
│   ├── release-changelog/     # CHANGELOG 生成
│   │   ├── SKILL.md
│   │   └── scripts/
│   │       └── update-changelog.mjs
│   ├── cf-agent-tools/        # CF/Confluence 文档访问、页面管理与 MCP 配置
│   │   ├── SKILL.md
│   │   ├── references/
│   │   ├── assets/
│   │   └── scripts/
│   └── <skill-name>/          # 每个 skill 一个子目录
│       └── SKILL.md           # 技能说明与使用方式
├── screenshots/               # 可选：技能截图或示例
├── README.md
├── CHANGELOG.md               # 可选
└── .gitignore
```

## 企业级规范

编写或修改 skill 时请遵循 **[SKILL-SPEC.md](SKILL-SPEC.md)**（企业级 skill 规范），其中约定：

- **元数据**：必填 `name`、`description`；选填 **tags**（标签）、**scope**（适用范围）
- **标签**：用于分类与检索，如 `release`、`changelog`、`script`
- **适用范围**：可注明适用平台、适用对象、触发场景、前置条件等
- 与通用 Agent-Skill 规范对齐，不绑定具体 Agent 平台或客户端

## 添加新 Skill

1. 在 `skills/` 下新建目录，如 `skills/my-coding-skill/`
2. 在该目录下创建 `SKILL.md`，包含：
   - 顶部 YAML frontmatter：`name`、`description`；建议加上 `tags`、`scope`（见 [SKILL-SPEC.md](SKILL-SPEC.md)）
   - 何时使用、如何使用、示例与注意事项
3. 提交并推送到仓库，团队通过 `npx skills add` 或插件市场更新即可使用。

## 更新

业务项目或用户目录下已通过 `npx skills add` 安装的 skill，可用以下命令同步更新：

```bash
npx skills check   # 检查是否有更新
npx skills update  # 更新已安装的 skills（拉取仓库最新内容）
```

## License

MIT
