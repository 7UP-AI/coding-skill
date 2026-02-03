---
name: example-coding-skill
description: 示例 Coding Skill 模板。用于演示团队 skill 的写法与结构，可复制此目录并修改为实际技能。
---

# Example Coding Skill

本 skill 为占位模板，便于团队参考并新增自己的 coding skill。

## 何时使用

- 需要参考如何编写一个 coding skill 时
- 复制本目录作为新 skill 的起点时

## 如何编写 SKILL.md

1. **Frontmatter**：顶部 YAML 块，至少包含 `name` 和 `description`。
2. **标题与说明**：一级标题为技能名，简短说明用途。
3. **何时使用**：列出应触发该技能的用户意图或场景。
4. **使用方式**：命令、步骤、参数说明。
5. **示例**：具体命令或对话示例。
6. **注意事项**：环境依赖、约定、限制等。

## 示例结构

```markdown
---
name: my-skill
description: 一句话描述该技能在什么场景下使用。
---

# My Skill

简短说明。

## 何时使用

- 用户说 / 做 X 时
- 需要 Y 时

## 使用方式

步骤或命令说明。

## 示例

\`\`\`bash
npx some-cli --option value
\`\`\`
```

## 维护

新增或修改 skill 后提交到本仓库，团队通过 `npx skills update` 或重新 `npx skills add` 获取更新。
