# 人生模拟器 V6｜ChatGPT ↔ Codex 项目交接中心

**工作分支：** `v6-rearchitecture`  
**用途：** 统一保存产品任务、开发回执、项目状态和交接规则。  
**边界：** 不直接修改 `main`、旧版 `life.html`、旧存档或正式历史事件资格。

## 目录导航
- [CURRENT-STATUS.md](CURRENT-STATUS.md)：当前唯一项目状态、最新提交和未关闭事项。
- [tasks/README.md](tasks/README.md)：ChatGPT 给 Codex 的开发任务，按任务编号归档。
- [codex-feedback/README.md](codex-feedback/README.md)：Codex 的交付反馈，按任务编号归档。
- [decisions/README.md](decisions/README.md)：经用户确认的产品决策；不把建议自动当作批准。
- [reviews/README.md](reviews/README.md)：ChatGPT 代码审查、体验验收、风险和待修复项。
- [handover/README.md](handover/README.md)：换对话/换开发会话时的接力信息。

## 工作流
1. 用户和 ChatGPT 讨论，确认需要实施的任务；ChatGPT 将任务说明写入 `tasks/TASK-YYYYMMDD-NNN.md`，标明验收标准、禁止变更范围和对应版本。
2. Codex 在 `v6-rearchitecture` 开发，使用新提交，不覆盖其他会话新增的文件；引用任务原文。
3. Codex 在 `codex-feedback/TASK-YYYYMMDD-NNN-REPORT.md` 写实施报告，记录代码 commit、改动文件、逐项验收、测试命令及结果、截图/日志链接、未完成项和真实设备限制。
4. Codex 更新 `CURRENT-STATUS.md` 的实际开发状态；“开发完成”不等于“用户验收通过”。
5. ChatGPT 读取最新状态、任务、报告及实际代码，对关键项复核后将审查结果放入 `reviews/`；用户试玩后才更新用户验收结论。
6. 每次换会话时先读本 README、CURRENT-STATUS.md，以及最新任务和报告。GitHub 链接是项目交接来源，不等于自动触发消息或自动监控。

## 写入要求
- 每个任务和报告采用唯一编号；已发布报告优先追加修订记录，避免抹掉历史。
- 对尚未验证的功能写 `PARTIAL` 或 `NOT TESTED`，禁止笼统写“全部通过”。
- 任何涉及架构重构、核心产品规则改变、存档格式大变动、覆盖旧分支的事项，先经用户确认。
- 多人/多会话同时编辑同一文件须先读取最新 SHA，并尽量用独立文件写入，减少冲突。
- 仓库为公开仓库：不写 API 密钥、访问令牌、个人信息、真实用户存档或隐私语音数据。
- Git 不跟踪空目录，因此目录由各自的 README.md 创建。
