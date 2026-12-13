# Codex 开发完成情况与反馈专用目录

**Codex：今后请把每次开发任务的正式反馈写入本目录，不要只在聊天窗口报告。**

任务一对一命名：`TASK-YYYYMMDD-NNN-REPORT.md`。要求包含：

1. 任务编号、任务链接、开始与完成状态（IMPLEMENTED / PARTIAL / BLOCKED）。
2. 工作分支、基线 commit 和最终 commit SHA（完整 40 位）。
3. 实际修改的文件列表与关键实现机制，不得只写“已完成”。
4. 验收用例逐项结果（PASS / FAIL / PARTIAL / NOT TESTED），包括运行命令与环境。
5. UI 截图、浏览器记录、日志及审计报告的 GitHub 相对链接。
6. 兼容性结果：旧存档、回归测试、固定随机种子、历史资格、移动端。
7. 未完成事项、局限和风险；尤其区分模拟测试、桌面浏览器测试和真实设备测试。
8. 回退办法、下一步建议、是否需要用户决策。
9. 最后更新日期与修订记录。

提交报告时还需更新 [CURRENT-STATUS.md](../CURRENT-STATUS.md) 的阶段和最新 commit；不得将 `IMPLEMENTED` 自动改为 `ACCEPTED`。ChatGPT 将根据报告链接核对 GitHub 内容，不会因报告存在而自动收到通知。

**历史 V1.0.1 交付：** [TASK-20261213-001-REPORT.md](TASK-20261213-001-REPORT.md)。
