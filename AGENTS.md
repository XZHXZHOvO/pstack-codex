# pstack-codex 项目约定

- `xzh` 是 `pstack-codex` 的项目所有者，对项目命名、功能设计和适配方案有最终决定权。
- `poteto`（Lauren Tan）是上游 pstack 的原作者。保留上游署名和 MIT 许可证。引用 `poteto-mode`、`poteto-agent` 等沿用的名称时，区分上游作者与本项目所有者。
- 在 `adapter/` 中修改适配规则、脚本和模板，在 `scripts/build.mjs` 中修改构建逻辑。运行 `node scripts/build.mjs` 重新生成插件，不直接编辑 `dist/`。
- 每项适配保持可独立验证和回滚。按功能拆分提交，记录验证结果和撤销方法。构建后运行 `node --test tests/*.test.mjs`，涉及 Codex 行为时按 [README](README.md#从本地复现) 运行对应的集成测试。
