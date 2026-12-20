# pstack-codex

xzh 维护的 Codex 插件，基于 Lauren Tan 的 [pstack 0.15.51](https://github.com/cursor/plugins/tree/8519d086ddfcc39141ee186d63fb30f27e30f4fb/pstack)。保留上游的 MIT 许可证和已有 Skill、角色名称。

当前实验版已验证 60 个 Skill 的发现、长文本传入、跨文件读取、项目级角色、子任务派发和消息通信。部分上游工作流仍依赖 Cursor 专有工具。

## 快速开始

使用 Node.js、Git、tar 和支持本地插件市场的 Codex CLI。在同一父目录下克隆本项目和上游仓库。构建脚本使用 [upstream.lock](upstream.lock) 指定的 Git 提交，完整克隆上游可保留所需历史。

```bash
git clone https://github.com/cursor/plugins.git cursor-plugins
git clone https://github.com/XZHXZHOvO/pstack-codex.git
cd pstack-codex
node scripts/build.mjs
codex plugin marketplace add "$PWD"
codex plugin add pstack-codex@pstack-local
```

在新的 Codex 会话中用 `$pstack-codex:poteto-mode` 开始任务。需要项目级角色时，在目标项目运行 `$pstack-codex:setup-pstack`。上游许可证见 [LICENSE](LICENSE)。

## 从哪里开始读

1. [本地市场](.agents/plugins/marketplace.json) 把 `pstack-codex@pstack-local` 指向 `dist/pstack-codex`。[构建脚本](scripts/build.mjs) 从 [锁定的提交](upstream.lock) 提取技能、指南和许可证，并添加 `adapter/` 下的文件。重新构建会替换生成目录，请在源文件里改。
2. 显式入口为 `$pstack-codex:poteto-mode`。构建时给涉及 Agent 或模型规则的 16 个入口加入同一份 [Codex 映射说明](adapter/docs/harness/codex.md) 的相对链接。Agent 读取说明，按照当前工具支持的参数派发子任务。没有后台程序拦截 `Task`。
3. 项目需要原生角色时，在目标仓库调用 `$pstack-codex:setup-pstack`。该入口指向[安装脚本](adapter/scripts/install-agents.mjs)，只在目标项目的 `.codex/agents/` 下安装 [poteto-agent](adapter/templates/agents/poteto-agent.toml) 和 [comment-sicko](adapter/templates/agents/comment-sicko.toml)。相同内容跳过。遇到冲突先报告，保留原件。请在新的受信任会话里检查角色是否可用。本阶段只处理角色初始化，模型偏好留到第 15 项。
4. 角色缺失或 `spawn_agent` 没有 `agent_type` 时，主 Agent 直接用通用 Agent，把角色说明、允许改动的文件、禁止事项和验收要求写进简报。需要补充时子 Agent 联系主 Agent。`swarm` 本来就使用通用 Agent。

默认显式传 `fork_turns: "none"`。只有任务依赖大量难以准确转述的历史决定时才用 `"all"`。这两个选项控制对话历史。分配并行写入范围时应单独核对工作目录。

## 派发后什么时候等

上游 [poteto-mode](https://github.com/cursor/plugins/blob/8519d086ddfcc39141ee186d63fb30f27e30f4fb/pstack/skills/poteto-mode/SKILL.md#L88) 默认启用 `run_in_background: true`。在本次验证的 Codex 环境中，`spawn_agent` 返回任务标识后，主 Agent 就能继续工作，无需传入这个字段。

例如，让子 Agent 核对一个模块时，主 Agent 可以先检查另一个独立模块。汇总前按任务标识找最终报告，缺少必要结果时才用 `wait_agent`。被唤醒后仍需核对消息来源、最新要求和实际证据。超时或其他任务完成都不能算作目标任务通过。这里的后台运行只验证了当前会话内的并发。

## 何时联系原 Agent

沿用 [pstack 的子任务交接规则](https://github.com/cursor/plugins/blob/8519d086ddfcc39141ee186d63fb30f27e30f4fb/pstack/skills/poteto-mode/SKILL.md#L100)。

- 当前任务还在执行时，用 `send_message` 补充要求，核对最终报告和实际操作。子 Agent 缺少发消息的工具时，可在最终报告里列出缺失信息。
- 修复、追加任务、重试和队列下一项默认新建 Agent。交给它原始简报、此后所有指令、上一轮报告和分支，标明哪些要求已被更新。
- 只有下一步依赖原 Agent 持有的状态，且迁移成本高，才用 `followup_task` 继续原线程。例如必须操作它仍在运行的进程。只需参考上一轮调查结论时，传递报告即可。

## 从本地复现

本次环境为 macOS、Node.js 26.5.0、Git 和 tar。两版 Codex CLI 分别为 0.154.0 和桌面内置 0.179.0-alpha.5.1。在本目录运行。需要同级 [cursor-plugins](https://github.com/cursor/plugins) 克隆包含锁定的提交。构建直接读取 Git 对象，只有 `--reference` 使用上游工作树中的 `harness/pstack/claude-code`，因此先核对上游提交与生成树。

```bash
git -C ../cursor-plugins rev-parse HEAD
node ../cursor-plugins/scripts/generate-pstack-harness-trees.mjs --check
node scripts/build.mjs
node --test tests/*.test.mjs
node scripts/check.mjs
node scripts/check.mjs --reference
node tests/dispatch-probe.mjs
```

用另一套 CLI 时传入其可执行文件路径。

```bash
desktop=/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex
node scripts/check.mjs "$desktop"
node scripts/check.mjs --reference "$desktop"
node tests/dispatch-probe.mjs "$desktop"
```

## 结果怎么看

- [包完整性](tests/package.test.mjs) 验证来源、许可、打包文件及相对路径，去除适配指引和 setup 的说明性改动后逐文件核对上游 Git 对象。[安装测试](tests/install-agents.test.mjs) 覆盖重复运行、补装、冲突、用户配置目录和符号链接。
- [安装检查](scripts/check.mjs) 在临时 HOME 和 CODEX_HOME 中安装插件，通过 App Server 的 `skills/list` 逐项核对 60 个 Skill 的名称、路径、内容和启用状态。[读取探针](tests/skill-probe.mjs) 显式选择长 Skill，再用独立只读会话验证 `poteto-mode`、`codex.md`、`investigation.md`、`why`、`unslop` 这条路径。每次工具回传都与安装缓存和生成包逐字节核对。
- [派发探针](tests/dispatch-probe.mjs) 在临时环境启用 `multi_agent_v2`，使用两个受信任的 Git 项目，只有一个运行安装器。每版 CLI 测 2 个角色 × 2 种安装状态 × 2 种历史策略。核对真实子线程、`agent_role`、开发者指令、任务简报、随机标记、工作目录和父任务收到的结果。
- 同一探针还会在任务运行中把读取范围从两个文件缩小到一个，核对实际命令和返回的随机值。后续任务默认在独立新线程接收交接材料。另设对照，确认消息会在已完成的线程排队，`followup_task` 可以唤醒它。这个对照只验证工具能力。
- 后台运行测试要求子线程先读完 `worker.md`，主线程随后读完自己的随机值，子线程才能继续读另一个文件并回报。主线程再读源文件复核。一组等报告，另一组继续执行普通命令并故意让子线程报错。日志显示实际是否调用了 `wait_agent`，以及复核接受或拒绝了哪份报告。
- 探针用本机回环端点编排模型响应。工具调用和角色注入由 Codex 执行，脚本指定调用顺序。真实 Agent 的抽样另记在迁移日志中。一次调查和一次注释清理无法覆盖全部工作流。

### 长 Skill 传入字节数

两版实测结果一致。各列为传入字节数 / 对应源文件字节数。适配说明会影响源文件大小。

| Skill | 上游 Claude Code 生成包 | pstack-codex |
| --- | --- | --- |
| poteto-mode | 8000 / 11426 | 11381 / 11381 |
| poteto-help | 8000 / 16148 | 16103 / 16103 |
| setup-pstack | 8000 / 8939 | 8727 / 8727 |
| statechart | 8000 / 13297 | 13297 / 13297 |

升级客户端或上游后重跑，特别留意 `poteto-mode` 末尾的 Playbooks 路由表。参考 [宿主的条件截断代码](https://github.com/openai/codex/blob/rust-v0.179.0-alpha.5.1/codex-rs/ext/skills/src/host_prompt.rs#L81-L102)。

## 下一项

第三阶段已覆盖 05–10。按迁移计划，第四阶段先做 16 用户交互，检查有、无提问工具时如何保留待决问题和用户选择。11–15 放在第五阶段处理。
