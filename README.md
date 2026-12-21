# Pstack

xzh 维护的 Pstack 仓库，在 Lauren Tan（poteto）的 [pstack 0.15.51](https://github.com/cursor/plugins/tree/8519d086ddfcc39141ee186d63fb30f27e30f4fb/pstack) 基础上增加 Codex 适配。保留上游 MIT 许可证、Skill 和角色名称。

Pstack 在 Codex 的 `$` 菜单里提供 6 个入口，另有 30 个工作流和 24 条工程原则按需读取。部分上游工作流仍依赖 Cursor 专有工具。

## 快速开始

首次安装需要 Git、Node.js 和支持插件的 Codex CLI。在任意目录执行这一行，从 [XZH Plugins](https://github.com/XZHXZHOvO/codex-plugins) 安装 Pstack。已有 `pstack@pstack-xzh` 的用户可继续用原安装，无需重装。

```bash
codex plugin marketplace add XZHXZHOvO/codex-plugins && codex plugin add pstack@xzh-plugins
```

**每个项目首次使用前，先在目标项目运行 `$pstack:setup-pstack`。** 完成后，在新的受信任会话中用 `$pstack:poteto-mode` 开始任务。上游许可证见 [LICENSE](LICENSE)。

### 六个入口

| 你想做什么 | 在 Codex 里输入 |
| --- | --- |
| 先看帮助，无需初始化 | `$pstack:poteto-help 我应该从哪里开始？` |
| 初始化项目或调整配置 | `$pstack:setup-pstack` |
| 开始一项任务 | `$pstack:poteto-mode 查一下重复通知的原因，先别改代码。` |
| 只改写提示词 | `$pstack:sharpen 让这条排障需求更具体。` |
| 补看当前对话进展 | `$pstack:ketchup 我上次发言后做了什么，还有哪些事等我决定？` |
| 学懂实现和设计原因 | `$pstack:teach 讲讲这个服务为什么要用幂等键。` |

从 v0.15.52 起，其他工作流可以用自然语言描述，或在主入口后点名，例如 `$pstack:poteto-mode swarm 分头检查三个模块。` 已保存的旧提示词和定时任务如果直接调用隐藏的命令，也要改成这个写法。插件不会改写你的定时任务。

### 旧安装方式仍然可用

[独立市场](https://github.com/XZHXZHOvO/codex-plugins/blob/main/.agents/plugins/marketplace.json)和本仓库的[兼容市场](.agents/plugins/marketplace.json)都使用 [marketplace 分支](https://github.com/XZHXZHOvO/pstack-codex/tree/marketplace)中的同一份插件。选一种安装即可。

| 安装来源 | Codex 插件标识 |
| --- | --- |
| XZH Plugins（推荐） | `pstack@xzh-plugins` |
| Pstack XZH（原命令、ZIP 和源码构建） | `pstack@pstack-xzh` |

原命令仍然有效，已分享的安装链接无需更换。

```bash
codex plugin marketplace add XZHXZHOvO/pstack-codex@marketplace && codex plugin add pstack@pstack-xzh
```

也可以下载 [Release 的 ZIP](https://github.com/XZHXZHOvO/pstack-codex/releases/latest)，按包内 `INSTALL.md` 安装。切换来源时参见[旧用户说明](https://github.com/XZHXZHOvO/codex-plugins#旧用户说明)。

Codex 中只启用一份名为 `pstack` 的插件，避免 `$pstack:poteto-mode` 无法加载。若使用过上游的 `pstack@cursor-plugins` 或更早的 `pstack@pstack-local`、`pstack-codex@pstack-local`，请先在 Codex 停用对应插件。Cursor 自己的安装不受影响。

### 从源码构建（开发用）

使用 Node.js、Git、tar 和支持本地插件市场的 Codex CLI。在同一父目录下克隆本项目和上游仓库。构建脚本使用 [upstream.lock](upstream.lock) 指定的 Git 提交，完整克隆上游可保留所需历史。

```bash
git clone https://github.com/cursor/plugins.git cursor-plugins
git clone https://github.com/XZHXZHOvO/pstack-codex.git
cd pstack-codex
node scripts/build.mjs
codex plugin marketplace add "$PWD"
codex plugin add pstack@pstack-xzh
```

### 发布与恢复

本地构建使用 [adapter/VERSION](adapter/VERSION) 作为插件版本。发版时同步更新该文件，从包含[发布工作流](.github/workflows/marketplace.yml)的 `main` 创建正式 Release，标签使用 `vX.Y.Z` 或 `X.Y.Z`。GitHub Actions 读取 GitHub 标为 Latest 的版本，按标签检出源码并运行构建和测试。发布包的插件版本取自标签，上游版本仍由 `upstream.lock` 锁定。预发布版不会切换安装源。

工作流会补齐 ZIP 和 `SHA256SUMS.txt`，核对已有附件，再以普通提交更新 `marketplace`。重跑时不会覆盖附件或重复提交相同内容。若构建失败，修复后可在 [Actions](https://github.com/XZHXZHOvO/pstack-codex/actions/workflows/marketplace.yml) 的 `main` 上选择 Run workflow，重新同步当前 Latest。需要回退时，把上一份正式 Release 设为 Latest 再手动同步。已安装的客户端不会因此自动回退。

## 第一次设置

直接输入 `$pstack:setup-pstack`。主 Agent 会先展示当前项目、三类子任务和可用选项。你可以接受默认值，也可以用自然语言改一项。无需手写配置文件。

| 子任务 | 常见用途 | 默认模型 | 默认推理强度 |
| --- | --- | --- | --- |
| 实现 | 写功能、修 Bug | GPT-6.3 Astra | xhigh |
| 评审 | 独立检查改动 | GPT-6.3 Astra | xhigh |
| 杂任务 | 整理样本、收集信息 | GPT-6.3 Astra | xhigh |

服务等级跟随 Codex 当前设置。子任务偏好只配置模型和推理强度，不切换速度。旧偏好里的 `service_tier` 会保留，派发时忽略。

在[引导](adapter/skills/setup-pstack/SKILL.md)里确认之前，预览和取消都不会写文件。确认后安装两个项目角色，并在项目的 `.codex/pstack.json` 中记录 `initialized: true`。全部接受默认值也会建立这份记录。旧版项目保留已有选择，首次升级需重新确认一次。没有用户级偏好文件。

即使可以写工作区，Codex 仍可能保护 `.codex/`。宿主可能另行要求授权写入。拒绝授权或安装失败时停止，按回执核对已写入的文件。完成设置后，想调整时再次运行同一个 Skill。例如“只把评审的推理强度降到 high，模型不变”。它会先展示变更，确认后只更新选中的字段。

这些默认值用于 Pstack 派发的子任务。主会话模型和全局设置不变。宿主仍可能要求用户明确指定模型，或限制可用模型和档位。遇到限制会说明原因。在干净环境里测试的 CLI 0.154.0 无法派发 GPT-6.3 Astra。

### 项目任务清单

首次 setup 默认在项目的 `.codex/config.toml` 启用执行进度工具。已有项目可重新运行 setup 选择启用。向导会展示拟写入的设置，已有明确的 `false` 时可选择保留。只调模型或推理强度不会改这个文件。

```toml
[tools.update_plan]
enabled = true
```

在新的受信任会话中使用默认模式执行任务，Agent 可通过 `update_plan` 更新清单。用 `/plan` 切换到 Plan 模式时，Agent 讨论方案、澄清选择并给出提案。此时宿主会拒绝执行进度更新，插件用文字列出步骤。回到默认模式后再按已确认的范围执行。工具可用性取决于客户端，清单不会自行启动任务。参见 [Codex 的工具开关](https://github.com/openai/codex/pull/41744) 和 [Plan 模式规则](https://github.com/openai/codex/blob/main/codex-rs/collaboration-mode-templates/templates/plan.md#plan-mode-vs-update_plan-tool)。

## 定时任务

[Cron](adapter/docs/harness/parts/23-cron.md) 每次在指定项目中开始独立会话。例如“每周一上午九点，在这个项目单独检查上周的失败测试，只在任务结果中报告，持续到我取消”。每次都重新检查项目和 setup 状态。

只有用户明确要求定时执行时，主 Agent 才按[调度规则](adapter/docs/harness/parts/23-automation.md)使用 Codex 的本地定时工具。安装插件、运行 setup 或执行普通 Playbook 都不会自动创建计划。工具不可用时仅说明限制。可在客户端的定时任务页面查看、暂停或取消。处理本地文件时需要电脑开机且应用运行。

- [Heartbeat](adapter/docs/harness/parts/23-heartbeat.md) 回到当前会话。例如“每 15 分钟回来检查这次 CI，全部通过或今天 18 点就停止”。只说“盯到 CI 结束”时，在当前任务中跟进，不创建计划。

## GitHub PR

在已完成 setup 的项目中使用 `$pstack:poteto-mode`，带上仓库和 PR 链接，说明要检查一次、准备或创建 PR，还是持续跟进。只问状态时只读一次。需要定时跟进时明确间隔与结束条件。创建 PR 不会开启监控，跟进到满足合并条件即停止。

优先使用 GitHub 插件。缺少某项能力时才考虑已安装并登录的 `gh`。按[操作范围](adapter/docs/harness/parts/24-access.md)分别核实推送、开 PR、回复、解决讨论和重跑 CI 的授权。不会自动安装 Bun 或启动上游监控脚本。

## 会话交接与经验提炼

先在项目中完成 setup。用以下示例明确要处理的范围。

| 目标 | 示例 |
| --- | --- |
| 暂停交接 | `$pstack:poteto-mode 暂停，给我一份可以在新聊天中使用的交接摘要。` |
| 继续指定会话 | `$pstack:poteto-mode 根据这份交接摘要继续，先核对当前分支和进度。` 也可以提供可核验的会话 ID。 |
| 回忆多次讨论 | `$pstack:poteto-mode recall 看看本项目最近七天对重试策略做过哪些决定。` |
| 复盘当前对话 | `$pstack:poteto-mode reflect 看这次排障有哪些经验值得写入现有 Skill。` |
| 提炼个人习惯 | `$pstack:poteto-mode automate-me 用本项目最近四周的记录起草我的工作偏好，先给我看建议。` |

暂停时默认在聊天里留下脱敏摘要。读取旧会话需要宿主提供相应工具，并先核对主机、项目和会话身份。[范围筛选脚本](adapter/scripts/history-scope.mjs)只处理传入的元数据。缺少读取能力时使用交接摘要、用户提供的材料和项目现状，并说明缺口。详情见[会话读取规则](adapter/docs/harness/parts/25-history.md)。

Reflect 只复盘当前对话。Automate-me 新建时默认看最近四周，更新时从上次可核实的修改开始。跨会话重复的模式需要用户确认，单次指令不会自动变成长期偏好。[写入规则](adapter/docs/harness/parts/25-skills.md)要求先预览并确认目标与改动。不会自动修改插件缓存、提交或发布。

## 从哪里开始读

1. [本地市场](.agents/plugins/marketplace.json) 把 `pstack@pstack-xzh` 指向 `dist/pstack-codex`。[构建脚本](scripts/build.mjs) 从 [锁定的提交](upstream.lock) 提取技能、指南和许可证，并添加 `adapter/` 下的文件。重新构建会替换生成目录，请在源文件里改。
2. [入口生成器](scripts/adapt-skills.mjs)保留所有 Skill 目录，插件清单只注册 `publicSkills` 中的六个目录。初始化向导自包含，帮助入口直接分段读取包内说明。其余 58 个技能先运行[项目检查](adapter/scripts/project-preferences.mjs)的 `--open <skill>`。检查通过后返回同目录的 `workflow.md` 正文。Agent 每个任务读一次 Codex 索引，按当前步骤补读规则。菜单可见性不限制读取本地 Markdown 的权限。
3. 初始化时，[安装脚本](adapter/scripts/install-agents.mjs)只在目标项目的 `.codex/agents/` 下安装 [poteto-agent](adapter/templates/agents/poteto-agent.toml) 和 [comment-sicko](adapter/templates/agents/comment-sicko.toml)。相同内容跳过。遇到冲突先报告，保留原件。请在新的受信任会话里检查角色是否可用。单独调整偏好时只更新项目内的 `.codex/pstack.json`。
4. 完成项目设置后，若当前会话还看不到角色，或 `spawn_agent` 没有 `agent_type`，主 Agent 可在授权范围内用通用 Agent，把角色说明、允许改动的文件、禁止事项和验收要求写进简报。需要补充时子 Agent 联系主 Agent。`swarm` 本来就使用通用 Agent。

默认显式传 `fork_turns: "none"`。只有任务依赖大量难以准确转述的历史决定时才用 `"all"`。这两个选项控制对话历史。分配并行写入范围时应单独核对工作目录。

### 适配规则怎么按需读

构建时，[索引说明](adapter/docs/harness/codex.md)加上[各个模块](adapter/docs/harness/parts)的首标题和链接，生成包里的 `docs/harness/codex.md`。工作流使用的标题链接继续有效。模块正文单独放在索引旁，每份最多 7,000 字节。这个上限是本项目的构建检查。实际工具输出仍可能被截断，入口要求分段补读。

每次派发前，先按[规则作用域](adapter/docs/harness/parts/14-rule-scope.md)核对工作目录和目标路径，把适用的规则交给子 Agent。新建项目验证技能写入 `.agents/skills/`。Codex 版不打包会搜索 Cursor 聊天的工作树审计脚本。[清理流程](adapter/skills/poteto-mode/playbooks/worktree-cleanup.md)使用本地 Git 证据，保留用途不明的工作树。

只读调查先读索引，再读[任务进度](adapter/docs/harness/parts/17-progress.md)和[只读权限](adapter/docs/harness/parts/18-readonly.md)。如果随后要检查 PR，再补读[权限](adapter/docs/harness/parts/24-access.md)和[检查步骤](adapter/docs/harness/parts/24-pr.md)。同一任务复用已读内容。模块由 Agent 按提示选择，测试会分别检查文件内容和索引链接。

## 派发后什么时候等

上游 [poteto-mode](https://github.com/cursor/plugins/blob/8519d086ddfcc39141ee186d63fb30f27e30f4fb/pstack/skills/poteto-mode/SKILL.md#L88) 默认启用 `run_in_background: true`。在本次验证的 Codex 环境中，`spawn_agent` 返回任务标识后，主 Agent 就能继续工作，无需传入这个字段。

例如，让子 Agent 核对一个模块时，主 Agent 可以先检查另一个独立模块。汇总前按任务标识找最终报告，缺少必要结果时才用 `wait_agent`。被唤醒后仍需核对消息来源、最新要求和实际证据。超时或其他任务完成都不能算作目标任务通过。这里的后台运行只验证了当前会话内的并发。

## 何时联系原 Agent

沿用 [pstack 的子任务交接规则](https://github.com/cursor/plugins/blob/8519d086ddfcc39141ee186d63fb30f27e30f4fb/pstack/skills/poteto-mode/SKILL.md#L100)。

- 当前任务还在执行时，用 `send_message` 补充要求，核对最终报告和实际操作。子 Agent 缺少发消息的工具时，可在最终报告里列出缺失信息。
- 修复、追加任务、重试和队列下一项默认新建 Agent。交给它原始简报、此后所有指令、上一轮报告和分支，标明哪些要求已被更新。
- 只有下一步依赖原 Agent 持有的状态，且迁移成本高，才用 `followup_task` 继续原线程。例如必须操作它仍在运行的进程。只需参考上一轮调查结论时，传递报告即可。

## 项目偏好与撤销

以下命令供检查引导过程时使用。先构建插件，再把 `project` 换成目标项目的绝对路径。第一条读取已保存的偏好，缺少文件时返回空偏好。第二条查看合并默认值后的方案。第三条预览单项修改。三条都不写入文件。

```bash
project=/absolute/path/to/project
prefs=dist/pstack-codex/scripts/project-preferences.mjs
node "$prefs" --project "$project"
node "$prefs" --project "$project" --plan
node "$prefs" --project "$project" --plan '{"version":1,"roles":{"review":{"reasoning_effort":"high"}}}'
```

`implementation`、`review` 和 `worker` 分别用于实现、评审和其他委派。主 Agent 读取偏好并按当前权限和工具参数决策。文件只保存建议，不能授权换模型、购买服务或绕过限制。模型选择与项目角色注册相互独立。

确认后，主 Agent 用 `--setup <revision> <patch> <config-revision>` 安装角色、启用清单并记录完成状态，随后用 `--ready` 核对设置。两个版本取自预览的 `revision` 和 `update_plan.revision`，文件不存在时为 `missing`。最后一项传 `keep` 可保留项目工具设置。保留展示值的补丁为 `{"version":1,"roles":{}}`。后续修改偏好用 `--apply <revision> <patch>`，无需重新安装角色。版本不符时停止。单独安装角色、旧的 `--init` 或仅写入偏好都无法完成初始化。

更新已有的 `config.toml` 后，保留 `PlanUndo` 后的回执。执行 `node "$prefs" --project "$project" --restore-plan "<回执>"` 可恢复原文。若文件后来被修改，撤销会停止。解析器使用随插件分发的 [smol-toml 1.9.1](adapter/vendor/README.md)，仅在验证其他配置项保持不变后写入。

保留每次输出的路径和 SHA-256。撤销一次更新时，用 `--restore <更新后的SHA-256> <Previous中的JSON>` 恢复先前的配置值。撤销首次安装时，只移除本次标记为 `Installed` 且确认路径无链接、内容哈希仍匹配的文件。保留已有、后来修改或来源不明的文件。撤回源代码与清理已安装的项目配置是两件事。

## P1 复核顺序

| 项目 | 检查重点 | 本地验证 |
| --- | --- | --- |
| 11 模型 | 对照显式选择、默认继承和未知模型拒绝 | `tests/11-model-probe.mjs` |
| 12 推理强度 | 对照请求和子线程里的生效值，检查不支持的等级 | `tests/12-effort-probe.mjs` |
| 13 服务等级 | 两版均缺少子任务独立设置字段，单测父级请求值的继承 | `tests/13-tier-probe.mjs` |
| 14 规则范围 | 个人、项目、子目录、同级覆盖文件和另一仓库的隔离 | `tests/rules-probe.mjs` |
| 15 项目设置 | 未初始化拦截、预览、取消、拒绝写入、重新授权、再次读取、派发及撤销保护 | `scripts/check.mjs`、`tests/15-setup-probe.mjs` 和单元测试 |
| 16 用户交互 | 默认模式文字提问、计划模式工具、部分回答和改选 | `scripts/check.mjs` |
| 17 任务跟踪 | 22 个 Playbook、3 个分阶段 Skill，默认模式收到两次原生更新，Plan 模式明确拒绝并回退到文字 | `scripts/check.mjs` 和单元测试 |
| 18 只读权限 | 临时项目的父子线程均能读取，追加与新建均应被拒绝 | `tests/18-readonly-probe.mjs` |
| 19 外部依赖 | 检查干净安装与临时测试清单下三个外部 Skill 的可见性 | `tests/19-dependencies-probe.mjs` |

生成初始任务清单可运行 `node dist/pstack-codex/scripts/playbook-steps.mjs feature`，加 `--json` 获取结构化结果。执行时对照原 Playbook 更新状态。缺少 `cursor-team-kit` 时，按[外部检查说明](adapter/docs/harness/parts/19-dependencies.md)记录替代证据和缺口。验证清单可见性不会运行外部 Skill。

## 从本地复现

本次环境为 macOS、Node.js 26.5.0、Git 和 tar。两版 Codex CLI 分别为 0.154.0 和桌面内置 0.179.0-alpha.5.1。在本目录运行。需要同级 [cursor-plugins](https://github.com/cursor/plugins) 克隆包含锁定的提交。构建直接读取 Git 对象，只有 `--reference` 使用上游工作树中的 `harness/pstack/claude-code`，因此先核对上游提交与生成树。

```bash
git -C ../cursor-plugins rev-parse HEAD
node ../cursor-plugins/scripts/generate-pstack-harness-trees.mjs --check
node scripts/build.mjs
node --test tests/*.test.mjs
verify_codex_client() {
  node scripts/check.mjs "$1" &&
  node scripts/check.mjs --reference "$1" &&
  node tests/dispatch-probe.mjs "$1" || return 1
  for probe in tests/1[1-9]-*-probe.mjs tests/rules-probe.mjs tests/25-history-probe.mjs; do
    node "$probe" "$1" || return 1
  done
}
verify_codex_client codex
# 仅在安装了对应桌面版本时运行下一行
verify_codex_client /Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex
# 对支持 GPT-6.3 Astra 和 GPT-6.1 Sol 的客户端，另测三类默认派发、单独降低评审和恢复
node tests/setup-defaults-probe.mjs /Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex
```

## 结果怎么看

- [包完整性](tests/package.test.mjs) 验证来源、许可、打包文件、相对路径和向导中的旧指令。适配过的内容核对目标行为，其他文件逐项核对上游 Git 对象。[安装测试](tests/install-agents.test.mjs) 覆盖重复运行、补装、冲突、用户配置目录和符号链接。
- [项目检查](tests/project-preferences.test.mjs) 逐个运行 59 个工作流的 `--open`，核对初始化前后返回的内容和项目隔离。[引导测试](tests/15-app-check.mjs) 在 Plan 模式使用结构化问题取消，在默认模式用文字改选。App Server 实际发出写入请求，测试先拒绝，用户模拟回复后再次授权。每版日志中预期出现一次 `rejected by user`。
- [安装检查](scripts/check.mjs) 在临时 HOME 和 CODEX_HOME 中安装插件，通过 App Server 的 `skills/list` 核对 6 个入口的名称、路径和启用状态，再逐字节核对缓存里的 60 份技能文件和 59 份工作流正文。[读取探针](tests/skill-probe.mjs) 在初始化前读取帮助，初始化后验证 `teach` 能读取 `how`、`why` 和 `unslop`。另从主入口读取 `statechart`，刻意触发截断，按入口给出的行号补读。
- [派发探针](tests/dispatch-probe.mjs) 在临时环境启用 `multi_agent_v2`，使用两个受信任的 Git 项目，只有一个运行安装器。每版 CLI 测 2 个角色 × 2 种安装状态 × 2 种历史策略。核对真实子线程、`agent_role`、开发者指令、任务简报、随机标记、工作目录和父任务收到的结果。
- 同一探针还会在任务运行中把读取范围从两个文件缩小到一个，核对实际命令和返回的随机值。后续任务默认在独立新线程接收交接材料。另设对照，确认消息会在已完成的线程排队，`followup_task` 可以唤醒它。这个对照只验证工具能力。
- 后台运行测试要求子线程先读完 `worker.md`，主线程随后读完自己的随机值，子线程才能继续读另一个文件并回报。主线程再读源文件复核。一组等报告，另一组继续执行普通命令并故意让子线程报错。日志显示实际是否调用了 `wait_agent`，以及复核接受或拒绝了哪份报告。
- 探针用本机回环端点编排模型响应。工具调用和角色注入由 Codex 执行，脚本指定调用顺序。真实 Agent 的抽样另记在迁移日志中。一次调查和一次注释清理无法覆盖全部工作流。

### 入口传入字节数

CLI 0.154.0 和桌面内置 CLI 0.179.0-alpha.5.1 实测结果一致。各列为传入字节数 / 对应入口文件字节数。

| Skill | 上游 Claude Code 生成包 | Pstack 的 Codex 生成包 |
| --- | --- | --- |
| poteto-mode | 8000 / 11426 | 1479 / 1479 |
| poteto-help | 8000 / 16148 | 809 / 809 |
| setup-pstack | 8000 / 8939 | 5441 / 5441 |
| sharpen | 未抽测 | 1127 / 1127 |
| ketchup | 未抽测 | 1264 / 1264 |
| teach | 未抽测 | 1291 / 1291 |
| statechart | 8000 / 13297 | 主入口按需读取 |

升级客户端或上游后重跑，特别留意 `poteto-mode/workflow.md` 末尾的 Playbooks 路由表。参考 [宿主的条件截断代码](https://github.com/openai/codex/blob/rust-v0.179.0-alpha.5.1/codex-rs/ext/skills/src/host_prompt.rs#L81-L102)。

## 验证范围

上述回环实验可核对 CLI 发出的请求、读写权限和工具消息。它们不验证线上模型权限、计费或模型自主选择工具的质量。只读测试针对临时项目中的文件写入，不覆盖外部服务。定时任务依赖客户端提供的工具，测试不注册真实计划，不执行远端 PR 写操作。插件未接入远程执行、云端 Agent、Benny 和自动合并。

[会话探针](tests/25-history-probe.mjs)在临时环境中通过本地模拟端点生成两个项目、三条同名会话，核对 App Server 项目过滤、按 ID 读取元数据和分页读取。安装检查分别核对五份工作流正文。两类检查均不查询个人历史，不代表每个客户端都向 Agent 开放历史工具。

Arena 只检查一次当前会话可用的模型。若有已获授权的模型，且能确认它与主 Agent 的模型来自不同厂商，就请它作为只读裁判评分。没有合适的模型或裁判执行失败时，主 Agent 继续独立评选、合并和验证，在结果中简记跳过。插件不会为此接入新厂商。
