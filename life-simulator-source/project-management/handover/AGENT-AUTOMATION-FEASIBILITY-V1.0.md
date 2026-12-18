# 三 Agent 实时自动交接技术预研 V1.0

基线 `37951f8e0e1124cc958b4efe810b0d3731c09aec`，目标仓库 `amyzhang8109-LA/future-lab-demo`，开发目标 `v6-rearchitecture`。建议优先试验 GitHub 事件触发独立运行器。当前能证明 GitHub 事件触发既有 CI，以及本机具备 Codex 无头入口。GitHub 事件启动已认证的 Codex 开发、将 QA 结论送入指定产品运行器两段均待联调。保留每小时备用检查及现有授权门禁。

## 实测证据

| 项目 | 操作和结果 | 边界 |
|---|---|---|
| GitHub Actions | `gh run list --limit 5 --json workflowName,event,status,conclusion,headSha,url` 返回 Source checks 的 push 和 pull_request 成功记录。PR #4 的 3e89d6a 对应 [运行记录](https://github.com/amyzhang8109-LA/future-lab-demo/actions/runs/50244178067) | 现有 CI，没有执行 Codex |
| Webhook / App | `gh api repos/amyzhang8109-LA/future-lab-demo/hooks`、`gh api repos/amyzhang8109-LA/future-lab-demo/actions/permissions`、`gh api installation/repositories` 均返回 403 Resource not accessible by integration | 当前凭据不可查看这些管理资源，安装状态及仓库管理员设置未知 |
| 身份和 PR | `gh api user --jq .login` 返回 amyzhang8109-LA，与产品侧核实一致。仓库 ID 1284915031。PR #4 head 为 `3e89d6a536b6e3a60e8777668250e61433758af3`，当时仅见 Vercel 评论 | 账号身份不证明共用账号下的评论来自哪个 Agent。没有真实 QA-REPORT 可用于联调 |
| Codex 本机 | `command -v codex` 返回 /opt/codex/bin/codex，`codex --version` 返回 0.172.0-alpha.2，`codex exec --help` 显示 JSONL、ephemeral、sandbox 参数 | 只验证入口，未启动认证模型调用。当前 shell 没有 OPENAI_API_KEY，其他凭据或额度未核实 |
| 当前平台工具 | 已暴露定时自动化及 Codex PR 附件工具。工具目录未发现 webhook schema 或可调用的事件启动任务入口 | 未验证唤起既有产品聊天。PR 附件只关联链接，定时检查继续保留 |
| 官方资料 | 以下四个文档页面均通过 curl 跟随重定向返回 200 | 文档能力不代表账号已开通或可执行 |

参考 [GitHub 事件](https://docs.github.com/en/webhooks/webhook-events-and-payloads)、[Codex GitHub Action](https://developers.openai.com/codex/github-action)、[CLI](https://developers.openai.com/codex/cli/reference)、[API Conversations](https://platform.openai.com/docs/api-reference/conversations)。

## A 方案及产品入口

- 正式 Issue 用 `issues.opened/edited/labeled/reopened` 作为唤醒信号，顶层 DEV-ORDER、QA-REPORT 用 `issue_comment.created`。QA 可由 `pull_request.opened/ready_for_review/synchronize` 唤醒。每次回读 Issue/PR/评论与当前 head，按协议正文和已批准范围判定。Actions 的 Issue 与评论事件依赖默认分支上已有 workflow。当前默认分支实施受保护时，优先 GitHub App Webhook，不把 workflow 私自装到 main。人工 `workflow_dispatch` 可用于已获授权的独立测试仓，事件触发来源和权限规则另测。使用 GITHUB_TOKEN 生成的多数事件不会递归启动 Actions，联调应使用获批 App token。
- 开发执行可选官方 Codex Action 或固定版本 CLI `codex exec --json`，在隔离 checkout 执行，返回退出码、JSONL 与测试证据。先用测试仓和受控模型凭据运行只读探针，随后验证有效派单才创建同仓 PR。禁止运行来自未经批准 PR 的任意脚本与同时向该进程暴露写凭据，尤其避免在 `pull_request_target` 下 checkout 并执行 PR 代码。受信调度进程负责 GitHub 写入，工作进程只提交结果给调度器校验。
- QA 报告可实时交给独立产品 API 运行器。Webhook 验证后只排队评论 ID，产品运行器按协议读取 PR、报告、任务、状态及批准设计，使用 Responses API 配合独立 Conversation 或任务上下文，输出结构化产品判断。策略层校验后才能由产品 App 写 DEV-ORDER 或 PRODUCT-REVIEW。需授权 API 项目、模型、预算，并确认独立产品运行器能承接现有决策。API Conversation 与既有 ChatGPT 对话没有已验证的直连。现阶段可用 GitHub PR 评论作为产品侧结果留档，回写现有 ChatGPT 对话的实时入口仍待平台提供及联调。

## 独立身份和最小权限

| 角色 | 单仓安装凭据及建议权限 |
|---|---|
| 产品 App | Metadata 读、Contents 读、Issues 写、Pull requests 写，用于发布/回执。任务文件通过用户批准的文档流程提交 |
| 开发 App | Metadata 读、Contents 写、Issues 写、Pull requests 写。由调度器将写入限定到 qa/task-* 与对应线程 |
| QA App | Metadata、Contents、Actions 读，Pull requests 写以发表评论。Issues 写仅在选用的 PR 评论 API 明确要求时添加 |
| 维护者 | 管理 App 安装、秘钥、分支保护、审计和暂停恢复。人工批准核心设计、阶段、合并与发布 |

优先三个 App/独立 bot，以不可变 actor ID、App/installation ID 和 repository ID 绑定角色。GitHub App Contents 写通常不能靠 token 按分支限制，需 ruleset/branch protection 与调度写入校验双层约束，保护 main、目标分支和 gh-pages，取消 App bypass。运行器使用短期 installation token，密钥只在受信进程，API 凭据按角色隔离。登录名已核实，身份与授权门禁本轮保持原状态。

## 轻量调度服务

GitHub App → HTTPS 接收器 → 持久队列与状态库 → 隔离的产品、开发、QA 运行器 → 受信回写器。低流量单实例可用持久卷 SQLite，若多实例则用 Postgres 唯一约束与行锁。先用原始 body 和 HMAC SHA256 常量时间校验，绑定 hook/install/repo 与允许事件，限制大小。先持久入队再返回 2xx，处理前用 GitHub API 回读，用户文本视作数据。

- 传输去重用 X-GitHub-Delivery。业务去重用 repo+task+订单 ID，以及 repo+PR+head SHA+QA 评论 ID。用唯一键、原子租约及 fencing 锁住同任务写操作。写 ACK/评论前核对旧记录和当前 SHA，回写超时先查 GitHub 上的订单标记再重试。每小时备用仍可发现缺失事件，启用写入前必须与实时入口共用租约和去重记录。
- 状态 READY → CLAIMED → DEVELOPING → QA_PENDING → PRODUCT_REVIEW → WAIT_USER/HOLD，失败可入 RETRY/BLOCKED。存尝试次数、租约、head 和下一次重试。429/5xx 指数退避并尊重 Retry-After，GitHub Webhook 失败需对账与重投。403、身份错误、冲突与旧 SHA 暂停；新提交应关联同任务原 PR，旧报告不能触发新 head。沿用三轮修复上限。
- 支持全局/仓库/任务暂停，领取、写入和重试前都检查。人工解除暂停、核心规则或阶段审批由批准记录绑定任务及 SHA。审计追加事件时间、身份、订单、SHA、决策原因、运行/证据 URL、ACK 和 PR，日志脱敏、限制访问及保留期。

## 实施顺序、成本与风险

1. 用户批准三身份及测试仓、管理员安装权限和预算。先启用只读路径，验证真实事件签名、两秒内入队目标、重复投递拒绝、同分支旧 SHA 拦截。
2. 在独立测试仓分别实测事件→Codex run ID 和 QA 评论→产品 run ID。逐项记录时间、URL、角色、SHA、API 返回、退出码，验证 API 产品上下文及回送结果。用测试标记，不污染正式 PR。
3. 接入开发/QA 写入，验证 ACK 一次、同 PR 更新、评论幂等、失败恢复、强制暂停与人工批准。小范围生产试点经批准后才使用 PR #4 的真实报告，若无实际缺陷就记录等待产品确认。
4. 估算为规划区间。Actions 公开仓标准托管 runner 通常可免分钟费，取决于实际 runner/计费与仓库配置。独立服务低负载规划 5–25 美元/月加存储及模型费，测试期开发和运维约 3–7 工程日。以每月 20 轮 × 3 角色 × 每角色平均模型费预算 0.5–3 美元估算，模型预算 30–180 美元/月，长上下文、重跑、浏览器及付费 runner 另计。核价以实际账号配置为准。
5. 主要风险为身份混用、过期 head、跑两次、以 PR 内容诱导越权、密钥泄露、现有产品上下文无法迁移及长任务成本。试点先设额度、短租约、只读策略和人工审批，监测从 webhook 到运行器开始的 P50/P95、失败率与重复回写。端到端延迟与生产可用性目前均未测。

本次提交仅包含预研文档，等待产品审查及用户批准实施。
