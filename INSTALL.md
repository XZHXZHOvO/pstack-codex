# Pstack · Codex 安装指南

由 xzh 维护，基于 Lauren Tan（poteto）的 [Pstack](https://github.com/cursor/plugins/tree/main/pstack)，保留 [MIT 许可证](dist/pstack-codex/LICENSE)。

需要 Node.js 和支持插件的 Codex CLI。Codex 中只启用一份同名的 `pstack`，避免命令冲突。Cursor 的安装不受影响。

## 从 GitHub 安装

有 Git 时，在任意目录执行这一行，从 [XZH Plugins](https://github.com/XZHXZHOvO/codex-plugins) 安装即可，无需下载 ZIP。已使用 `pstack@pstack-xzh` 的用户可继续使用，旧命令仍有效。请勿同时启用两份 Pstack。

```bash
codex plugin marketplace add XZHXZHOvO/codex-plugins && codex plugin add pstack@xzh-plugins
```

## 已下载 ZIP 时

若选择 ZIP 安装，直接使用解压后的本地市场 `pstack-xzh`，跳过上方 GitHub 安装命令。保留整个解压目录，包括隐藏文件，在包含 `INSTALL.md` 和 `dist` 的目录打开终端。macOS 或 Linux 执行以下命令。

```bash
codex plugin marketplace add "$PWD"
codex plugin add pstack@pstack-xzh
```

## 在目标项目使用

在 Codex 输入 `$`，Pstack 提供六个入口。初始化前可用 `$pstack:poteto-help` 查看帮助。

在 Codex 中打开要工作的项目，输入 `$pstack:setup-pstack`，按引导确认项目配置。每个项目首次使用时运行一次。然后在该项目新建受信任的会话，试试下面的请求。

```text
$pstack:poteto-mode 请梳理项目的目录结构和测试入口，只读分析，不修改文件。
```

也可以直接用 `$pstack:sharpen` 改写提示词、`$pstack:ketchup` 回顾本轮进展、`$pstack:teach` 理解代码。其他工作流在主入口后点名，例如 `$pstack:poteto-mode recall 回顾本项目最近一周的设计决策。`

[完整说明](https://github.com/XZHXZHOvO/pstack-codex#readme) · [反馈问题](https://github.com/XZHXZHOvO/pstack-codex/issues)
