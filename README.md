# coding-skills

团队共用的 Coding Skills 仓库，用于存放与代码开发、工程规范、协作流程相关的 Agent Skills。

## 前置要求

- 已安装 Node.js
- 可执行 `npx skills` 命令

## 安装

### 快速安装（推荐）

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

### Claude Code 插件市场

在 Claude Code 中执行：

```
/plugin marketplace add <your-org>/coding-skills
```

然后通过 **Browse and install plugins** 选择并安装需要的 skill。

## 目录结构

参考 [baoyu-skills](https://github.com/JimLiu/baoyu-skills/tree/main)：

```
coding-skills/
├── skills/           # 所有 skill 的根目录
│   └── <skill-name>/ # 每个 skill 一个子目录
│       └── SKILL.md  # 技能说明与使用方式
├── screenshots/      # 可选：技能截图或示例
├── README.md
├── CHANGELOG.md      # 可选
└── .gitignore
```

## 添加新 Skill

1. 在 `skills/` 下新建目录，如 `skills/my-coding-skill/`
2. 在该目录下创建 `SKILL.md`，包含：
   - 顶部 YAML frontmatter：`name`、`description`
   - 何时使用、如何使用、示例与注意事项
3. 提交并推送到仓库，团队通过 `npx skills add` 或插件市场更新即可使用。

## 与 baoyu-skills 的差异

| 项目           | baoyu-skills        | coding-skills     |
|----------------|---------------------|-------------------|
| 定位           | 内容创作与发布      | 团队编程与工程    |
| 典型技能       | 小红书配图、信息图  | 代码规范、PR、CI  |
| 安装方式       | `npx skills add jimliu/baoyu-skills` | `npx skills add <org>/coding-skills` 或本地路径 |

## 更新

```bash
npx skills check   # 检查是否有更新
npx skills update  # 更新已安装的 skills
```

## License

MIT
