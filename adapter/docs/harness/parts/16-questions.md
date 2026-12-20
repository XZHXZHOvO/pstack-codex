## User questions

Only the main Agent asks the user. Workers follow [worker.md](../../skills/poteto-mode/worker.md), report missing decisions to the parent and never prompt the user. Reuse existing answers and investigate observable facts first. Respect no-question workflows such as Autonomous run. A question never substitutes for a required permission check.

- For `AskQuestion`, inspect the current mode and tools, including the `message_user` namespace. Use `request_user_input` or the available async equivalent only when permitted. A listed tool can be Plan-only. Match the schema and keep stable question IDs.
- If unavailable, rejected or unable to represent the choices, use a permitted chat question. Keep the original choices and selection count where allowed. For `automate-me`, preserve multiple selections even without `allow_multiple`. Use an open question when the host forbids written menus.
- Track each question, choices and status in the conversation and relevant handoffs. Apply explicit replies by ID or clear context. Keep partial answers, update changed decisions and leave unresolved items pending. Never infer consent from a default, an empty reply or a timeout. Avoid duplicate prompts while an async request is open.
- Continue independent work. Label reversible assumptions separately. Pause dependent actions until required input arrives. If the user cannot be reached, report the open question and what it blocks.
