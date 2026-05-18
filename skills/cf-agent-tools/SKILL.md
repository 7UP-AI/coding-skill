---
name: cf-agent-tools
description: "Use when working with CF/Confluence docs: search pages, read pages, fetch by title, list spaces/images, run CQL, create/copy/update pages, configure confluence MCP, or connect Confluence to an IDE Agent through local API tools."
meta:
  tags:
    - cf
    - confluence
    - mcp
    - docs
    - knowledge-base
    - nodejs
    - agent-tools
  install: global
  audience: team
  trigger: 搜索/读取/总结 CF 文档、查看页面图片、创建/复制/编辑 Confluence 页面、配置 mcp-confluence、把 Confluence 接入支持 MCP 的 Agent
  prereq: [Node.js 18+, CF 或 Confluence 账号凭证]
---

# CF Agent Tools

提供 CF/Confluence 文档访问与页面管理工作流：优先使用已配置的 MCP 工具；没有 MCP 时，使用本 skill 的本地 CLI 直接访问 Confluence REST API。默认优先使用只读能力；当用户明确要求创建、复制或编辑 CF 页面时，本 skill 允许通过本地 CLI 执行对应写操作。

## 何时使用

- 用户说「搜索 CF/Confluence 文档」「读取某个页面」「按标题找文档」
- 用户问「文档里有什么图片/附件截图」
- 用户明确要求「创建 CF 文档/页面」「复制 CF 文档/页面到同级目录」「编辑 CF 文档/页面」
- 需要在支持 MCP 的 Agent 或客户端中配置 `confluence-mcp-server`
- 需要复用本地 agent workflow 访问和管理 CF 文档
- 需要验证 CF/Confluence 凭证、空间权限或 CQL 查询

## 前置条件

- Node.js 18+（CLI 使用原生 `fetch`，无额外依赖）
- CF/Confluence 基础地址，例如 `https://confluence.example.com`
- 至少一种认证方式：Basic、Bearer Token 或 Cookie
- 默认不做写操作；用户明确要求创建/复制/编辑页面时，才使用本地 CLI 的 `create`、`copy` 或 `update` 命令
- 支持显式编辑页面，但必须先读取当前版本，再执行不带 `--confirmUpdate` 的 `update` 预检；真实更新必须在用户看过预检结果并明确确认后执行。默认不删除页面

## 使用策略

1. 如果当前运行环境已有 `confluence` MCP server，优先调用 MCP 工具：
   - `search_pages`
   - `get_page`
   - `get_page_by_title`
   - `get_spaces`
   - `search_with_cql`
2. 如果 MCP 未配置或不可用，读取 [references/auth.md](references/auth.md)，让用户在自己的终端执行本地 CLI 的 `token` 命令，交互式输入用户名和密码并生成本地认证 token。
3. 不要让用户把用户名、密码或 token 发到聊天里；模型不接触真实凭证。
4. 使用 `scripts/cf-confluence.mjs` 做最小可验证操作：先 `spaces` 或带 `--spaceKey` 的 `search`，再 `read`。
5. 用户明确要求创建页面时，使用 `create`；明确要求复制页面时，使用 `copy`；明确要求编辑页面时，先 `read` 获取当前版本，再使用不带 `--confirmUpdate` 的 `update --version <currentVersion>` 做预检。创建前先检查同空间同名页面，避免重复标题。
6. `update` 的真实写入有两层确认：Agent 只有在用户看过预检摘要并在当前对话轮明确确认后，才允许追加 `--confirmUpdate`；CLI 仍会要求在交互式终端输入精确确认短语，非交互环境会拒绝写入。
7. 需要配置 MCP 客户端时，使用 [assets/mcp-server-config.example.json](assets/mcp-server-config.example.json) 作为通用模板，并按目标客户端的配置格式包裹。
8. 需要 API 细节、参数、CQL 示例时，读取 [references/confluence-api.md](references/confluence-api.md)。

## 本地 CLI

脚本位置：`scripts/cf-confluence.mjs`。在任意目标项目根目录执行：

```bash
node /path/to/cf-agent-tools/scripts/cf-confluence.mjs <command> [options]
```

常用命令：

```bash
# 让用户在本地终端执行：隐藏输入密码，验证后写入本地 cf.env
node /path/to/cf-agent-tools/scripts/cf-confluence.mjs token --url "https://confluence.example.com/pages/viewpage.action?pageId=123456"

# 列出空间，验证凭证和权限
node /path/to/cf-agent-tools/scripts/cf-confluence.mjs spaces --limit 10

# 关键词搜索；知道空间时优先加 --spaceKey
node /path/to/cf-agent-tools/scripts/cf-confluence.mjs search --query "API 文档" --spaceKey DEV --limit 10

# 按页面 ID 读取内容
node /path/to/cf-agent-tools/scripts/cf-confluence.mjs read --id 123456

# 提取页面中的图片附件引用
node /path/to/cf-agent-tools/scripts/cf-confluence.mjs images --id 123456

# 创建页面，可指定父页面；bodyFile 内容必须是 Confluence storage HTML
node /path/to/cf-agent-tools/scripts/cf-confluence.mjs create --spaceKey DOCS --parentId 654321 --title "新页面标题" --bodyFile ./page-storage.html

# 复制页面到同级目录，默认复制附件；也可用 --parentId 指定新父级
node /path/to/cf-agent-tools/scripts/cf-confluence.mjs copy --id 123456 --title "新页面标题"

# 编辑页面预检：默认不会写入，只输出变更摘要
node /path/to/cf-agent-tools/scripts/cf-confluence.mjs update --id 123456 --version 23 --title "新标题" --bodyFile ./page-storage.html

# 用户明确确认后，才允许执行真实写入；脚本仍会要求输入精确确认短语
node /path/to/cf-agent-tools/scripts/cf-confluence.mjs update --id 123456 --version 23 --title "新标题" --bodyFile ./page-storage.html --confirmUpdate

# 按标题读取，可限定空间
node /path/to/cf-agent-tools/scripts/cf-confluence.mjs title --title "开发者指南" --spaceKey DEV

# 高级 CQL
node /path/to/cf-agent-tools/scripts/cf-confluence.mjs cql --cql "type=page AND space=DEV" --limit 20
```

默认读取当前项目下 `skills/cf-agent-tools/.local/cf.env`，也可用 `--env <path>` 指定。`--url` 可传页面 URL 或实例 URL；页面 URL 带 `/confluence`、`/wiki` 等上下文路径时，CLI 会推断出正确的 Confluence base URL。

## 凭证约定

不要提交凭证。建议在使用方项目内创建：

```text
skills/cf-agent-tools/.local/cf.env
```

可从 [assets/env.example](assets/env.example) 复制字段名。支持的变量别名：

- `CONFLUENCE_BASE_URL` 或 `CF_BASE_URL`
- `CONFLUENCE_USERNAME` 或 `CF_USERNAME`
- `CONFLUENCE_API_TOKEN`、`CF_API_TOKEN` 或 `CF_PASSWORD`
- `CONFLUENCE_BASIC_TOKEN` 或 `CF_BASIC_TOKEN`
- `CONFLUENCE_BEARER_TOKEN` 或 `CF_TOKEN`
- `CONFLUENCE_COOKIE` 或 `CF_COOKIE`

env 文件支持普通 `KEY=value`、`export KEY=value`，以及单引号或双引号包裹的值。

推荐使用本地 token 生成命令：

```bash
node /path/to/cf-agent-tools/scripts/cf-confluence.mjs token --url "https://confluence.example.com/pages/viewpage.action?pageId=123456"
```

该命令必须由用户在自己的终端执行。脚本会提示输入用户名和密码，密码不会回显；生成 token 后会先调用 Confluence REST API 验证用户名密码是否正确，默认验证超时为 15 秒。验证成功后把 `CONFLUENCE_BASIC_TOKEN` 写入 `skills/cf-agent-tools/.local/cf.env`，打印生成的 `CONFLUENCE_BASIC_TOKEN=...` 供用户在本地留存，并主动恢复终端输入状态、结束命令行交互。用户名和密码不需要进入聊天上下文。

## Agent 执行规则

- 搜索前尽量限定空间、标题关键词或 CQL 条件，避免拉取过多页面。
- 如果缺少认证，提示用户在本地终端运行 `token --url <CF 页面 URL>`；用户确认执行完成后，再运行 `read`、`search` 或 `spaces`。
- 读取页面后优先返回标题、空间、版本、URL 与摘要；只有用户需要时再展开完整 `body.storage.value`。
- 用户询问图片时，优先运行 `images --id <pageId>`，返回图片文件名、尺寸属性、下载地址和附近上下文；不要为了找图片而把完整 storage HTML 暴露给用户。
- 对 `body.storage.value` 保持为 Confluence storage HTML，不要擅自改写成 Markdown 后再回写。
- 创建页面时使用 `create --spaceKey <key> --title <title> [--parentId <id>] [--bodyFile <path>|--body <storage-html>]`；创建前必须检查同空间同名页面，发现冲突则停止。
- 复制页面时使用 `copy --id <sourceId> --title <newTitle> [--parentId <id>]`；CLI 会读取源页面 storage 正文创建新页面，并默认复制源页面附件。源 CF 的 `/copy` 接口不可用时也能工作。
- 编辑页面时先 `read --id <pageId>` 获取当前 `version.number` 和完整 storage 正文，再使用 `update --id <pageId> --version <currentVersion> [--title <title>] [--bodyFile <path>|--body <storage-html>]` 做预检。预检默认不会写入，只输出变更摘要；必须把预检摘要展示给用户，并在用户当前对话轮明确确认后，才允许追加 `--confirmUpdate` 执行真实更新。CLI 会再次要求输入 `UPDATE <pageId> <version>`；非交互终端或确认短语不匹配时必须停止。如果版本不一致，CLI 必须停止并提示重新读取，避免覆盖他人修改。
- 对认证失败、无权限、无搜索结果分别诊断：凭证、空间权限、CQL/关键词。
- 默认不删除页面；如果用户要求删除页面，先确认权限、回滚和审计策略，本 skill 当前不提供删除命令。

## 文件清单

- `scripts/cf-confluence.mjs`：无依赖 Confluence REST CLI，支持读取、搜索、图片提取、创建、复制、更新预检与确认更新
- `references/auth.md`：认证与本地凭证规则
- `references/confluence-api.md`：MCP 工具与 REST API 映射
- `assets/env.example`：本地 env 模板
- `assets/mcp-server-config.example.json`：通用 MCP server 配置片段
- `.gitignore`：忽略本地 `.local/` 凭证目录
