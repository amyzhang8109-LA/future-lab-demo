# 可转发Codex｜V6-TECH-010-PREP 只读Schema预审与隔离契约检查（非正式TECH-010开发）
**任务书发布日期：2026-12-13；授权范围：只读真实仓库 + 新增隔离验证/报告。** 产品负责人已经授权提前安排有价值的Codex工作；然而**尚未批准正式Schema、TECH-010/011生产功能开发、数据库迁移或1977机会**。执行前请核验仓库最新branch状态，不要以任务书中的审批候选当成最终字段设计。

## 1. 工作位置
仓库`amyzhang8109-LA/future-lab-demo`，只使用`v6-rearchitecture`，绝不改main。项目根`life-simulator-source/`。新交付仅写`life-simulator-source/audit/v6-tech010-prep/`，不要更改源代码/现有schema/validator/旧档/原GDD/原始ZIP。记录当前SHA、环境、实际命令；不在同一分支覆盖其他人新提交，如有并行变更先fetch和reconcile。

## 2. 必读精确来源（不存在时报告，禁止猜）
- `design/V6-D03/release/P2-V1.0-RC/30_CORE-01至05正式合同原则审批台账_V0.2.csv`
- `design/V6-D03/release/P2-V1.0-RC/31_CORE五项已批合同原则与Schema未批边界_V0.2.md`
- `design/V6-D03/release/P2-V1.0-RC/32_SCHEMA-01最小正式结构分层审批候选_V0.1.md`
- `design/V6-D03/release/P2-V1.0-RC/33_SCHEMA-01逐字段候选与权威规则_V0.1.csv`
- `design/V6-D04/snapshot.schema.json`、`design/V6-D04/validate.py`、`design/V6-D04/01_实体与字段字典.md`、`02_关系与主外键.md`、`03_行动与行为证据协议.md`
- `audit/v6-tech009/01_existing_code_audit.md`、`03_d04_d06_schema_diff_proposal.md`、`04_p2_test_matrix.csv`、`07_risks_and_approval_requests.md`
- `design/V6-D03/release/P2-V1.0-RC/01_12项关键规则与状态转移_待批.csv`、`17_D04-D06逐字段Schema差异及发布门槛_V0.2.md`

## 3. 具体工作及产出
**任务A｜真实Schema兼容矩阵**：以实际JSON Schema/validator为唯一已存在定义，遍历候选19组新增字段（不必强行作为19个叶子字段），逐一列出：现存/不存在、候选数据类型、required/nullable、默认值是否安全、FK/唯一索引、主写入方、为什么原版additionalProperties=false会拒绝、建议新的schemaVersion以及旧档策略。**不修改正式Schema**。给出`01_actual_schema_inventory.md`、`02_candidate_field_diff.csv`。对建议冲突、缺失语义单独列出待决策，不替产品批准。
**任务B｜版本与工资双写静态追踪**：定位旧`life.html:settleOneYear`写入`salaryYear`与TECH007/008经济`pay`实际写余额的路径，画出同一个lifeId+period业务可能重复发薪的路径；提出最多两种**版本隔离方案**、边界条件及旧档风险，不能改原逻辑。输出`03_payroll_single_writer_review.md`。明确“同一个周期不同commandId”不能重复执行，若当前原型未支持如实标BLOCKED。
**任务C｜唯一事务和机会预锁接口**：核查现有`lifeId/revision/rngState/commandId/actionInstanceId`的真正作用范围，对比TECH008是否在start以前锁资格/席位；明确并发最后一席、重复付款、跨年时间互斥、失败回滚至少四个阻塞的可执行契约。输出`04_transaction_opportunity_contract.md`，并将14项CORE-Q映射为可执行/缺处理器/待产品审批。
**任务D｜D06因果、旧档恢复差异**：直接对照`receipts.parentId`、`causal.sourceReceiptId`、`memoir.sourceReceiptId`和`migration.originalSHA256`，审查多来源FK与循环检查、只读旧档、已提交冲正、BR-07浏览器配额。输出`05_causality_migration_gaps.md`，明确**哪些不能由隔离SQLite测试替代**。
**任务E｜隔离Schema验证（允许新增）**：只在`audit/v6-tech010-prep/`添加最小候选Schema校验脚本/测试夹具；其数据全标`FICTIONAL_QA_ONLY`，不得创建可执行1977招生。验证正向字段结构和负向情况，尤其新字段与旧additionalProperties=false不兼容、跨人生回执、资金重复、未锁席位、回滚失败。不在基线validator打补丁。任何不能实际执行的标`BLOCKED`，不可伪造PASS。输出`06_preflight_test_matrix.csv`、`logs/`、`README.md`。
**任务F｜审批要点输出**：`07_schema_gate_decision_requests.md`明确SG-01~05，每项列可批准、待调整、需要输入证据、潜在影响的原文件、回滚方案、迁移路径；不自行宣布已批。

## 4. 绝对禁止
- 禁止修改`design/V6-D04/snapshot.schema.json`、`validate.py`、任何正式数据库、`life.html`、生产runtime、旧存档、原75 ACT/120天赋/30挑战/8评分/原GDD/原始ZIP。
- 禁止实施TECH-010/011正式代码、修改`main`或启用`OP_CN_1977_01`；`history.enabled=false`、`meta.mode=FICTIONAL-QA-ONLY`必须保留。
- 具体工资、考试分数、学制、NPC概率、时间值、`P2-C01~12`与`P2-PAR01~10`仍PROPOSED。17项三档数值仅BALANCING_DRAFT；不得纳入生产或宣称历史事实。
- 不能把TECH009的4隔离PASS/40正式BLOCKED、CORE-Q14个NOT_RUN或TECH006 BR-07未验证说成P2集成通过。
- 不得擅自将旧档静默升级；任何元数据、枚举、实体字段改动都只能写在隔离候选目录并列审批。
- 本任务**不需要Codex等待额外确认即可开展只读审查与隔离验证**；一旦必须越过以上权限，停止对应工作并报告阻塞。

## 5. 最终提交验收
仅将`audit/v6-tech010-prep/`内文件提交至`v6-rearchitecture`；先运行`git diff --name-only <start_sha> HEAD`和状态检查确保没有保护文件被修改；提交前复核无生产数据写入。最终答复提交commit SHA、逐项PASS/FAIL/BLOCKED测试真实数量、日志、七项交付文件、建议SG-01~05优先级和可向产品负责人申请的**精确审批对象**。报告结束语必须明确：这是**SCHEMA PREFLIGHT ONLY，NO FORMAL SCHEMA OR TECH-010 IMPLEMENTATION**。
