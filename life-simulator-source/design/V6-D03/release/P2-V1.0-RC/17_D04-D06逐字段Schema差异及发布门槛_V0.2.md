# V6-D03 P2｜D04/D06 Schema Diff 逐字段与运行准入审查 V0.2

**状态：SCHEMA_REVIEW_PROPOSAL_ONLY / NO_SCHEMA_FILE_CHANGE / NOT_TESTED。** 本文基于D04-A现有`01_实体与字段字典.md`、`02_关系与主外键.md`、`03_行动与行为证据协议.md`，不直接修改`snapshot.schema.json`或`validate.py`。GATE-S01~04只批准产品结构，不批准以下字段、枚举和实施方案。

## 一、对照实际D04-A字段，不把候选字段冒充已存在
|Diff ID|权威事实|当前D04-A字段（已存在）|候选最小扩展（未批准）|写入所有者与校验门槛|是否首发必需|
|---|---|---|---|---|---|
|DIFF-01|发行机会与资格|education.opportunityId; education.stages; history; receipts|opportunityInstances; eligibilitySnapshotRef; termsVersion; opportunityKind; issuerId|world/opportunity受信处理器，禁止客户端伪造发行者|P2-MUST|
|DIFF-02|锁定名额与公开承诺|receipts.actionInstanceId; receipts.stage|capacityRef; lockedThresholdVersion; rankOrWaitlistTermsRef; expiresAt|机会状态必须与发布名额、到期和公开承诺一致|P2-MUST|
|DIFF-03|挑战结果与业务结果|growth/evidence/receipts; education.stages|challengeInstanceId; scoredResultRef; decisionReceiptId; outcomeTermsRef|challenge只提交成绩/规则结果，education/career提交后续履约|P2-MUST|
|DIFF-04|在读与毕业|education.credential nullable; education.stages|enrollReceiptRef; completedStudyPeriods; graduationReceiptRef|教育周期已完成才能新授学历，旧档已有学历不覆盖|P2-MUST|
|DIFF-05|招聘与实际工资|contracts.startReceipt; amountDue; paid; accounts; journal|offerReceiptRef; workPeriodRef; obligationId; settlementKey|career履约生成应付，economy付款增个人现金|P2-MUST|
|DIFF-06|NPC定向同意|relations.consent yes/no/unknown; npcs.goal/nextTick|consentPurpose; consentScope; consentAmount; expiry; responseReceiptRef|npc/relations同意与economy转款分离|P2-MUST|
|DIFF-07|统一时间|meta.clockCursor; receipts.time; practices.start/end|periodBudget; timeReservationRef; consumedTimeReceiptRef|time是共享时间占用唯一写入方；计划不等于履约|P2-MUST|
|DIFF-08|因果/回忆来源|receipts.parentId; causal.sourceReceiptId; memoir.sourceReceiptId|receiptSources; causalRuleVersion; visibleToPlayer|D06真实多来源；memoir只读且不能造人生事件|P2-MUST|
|DIFF-09|存档幂等与跨年|meta.lifeId/revision/rngState; receipts.commandId/actionInstanceId|businessSettlementKey; commandDigest; rejectDiagnosticRef|D04协调器确保业务一次结算、跨年回放返回原结果|P2-MUST|
|DIFF-10|人生分支与兼容迁移|meta.lifeId; migration.originalRef/originalSHA256|originSnapshotRef; branchRuleVersion; branchCreationReceipt|life协调器/D07；不同人生资产、回执和RNG独立|P2-MUST|
|DIFF-11|历史与模拟的隔离|meta.mode仅FICTIONAL-QA-ONLY; history.enabled=false|eraProvenanceClass; reviewedOpportunityFlag; gameConfigVersion|历史正式机会需要独立资格审查和产品/运行许可，不能仅改枚举|P2-MUST|
|DIFF-12|基础健康与成长|persons.health nullable; practices; growth; evidence|wellnessEventRef; healthPracticeSubtype|健康处理器只能消费实际完成实践，T080/ACT058不自动执行|P2-LITE|

## 二、必须保持的已有约束
- D04-A中的`meta.mode`当前**只有**`FICTIONAL-QA-ONLY`，`history.enabled`固定为`false`，所以不能把“产品门槛结构批准”推断为真实1977机会放行。
- `relations.consent`当前仅`yes/no/unknown`，不具备特定用途与额度的授权语义；`receipts.parentId`仅单父回执，不代表多源因果已实现。
- `journal.kind`目前仅`tuition/salary/investment/principal/interest/loan`，家庭照护/服务消费如果正式需要新增交易种类，则须单独Schema审批。
- 现有`contracts.paid`与`accounts.closing`和`journal`有核对需求。新增`obligationId`后不得把应付工资视作现金。
- 跨人生唯一约束按`lifeId`隔离，既有`commandId`和`actionInstanceId`在年度推进后仍必须幂等；失败、拒绝、冲正持久化尚待独立定义。
- D04-A是**隔离QA草案**；TECH005隔离测试、D04-A独立校验和前端演示都不能代替真实P2集成。

## 三、D06因果接口先审五项事务
|场景|必要来源|合法后果|不能出现的伪因果|
|---|---|---|---|
|考试达线|锁定资格+有效挑战成绩+公开条款|候选录取/候补结果|考试成功自动入学/毕业|
|家人借款|NPC特定用途的真实同意+economy支付|真正资金转移+关系事件|好感高自动划款|
|工作工资|合同+开始上班+实际履约+付款|工资义务和实收分别成立|报名或offer自动收入|
|年度健康成长|可信ACT049/058行为子类完成回执|只依已批规则成长|普通备考自动触发T014/T080|
|平行人生回忆|本lifeId的已提交回执|叙事回顾或新人生的独立初态|复制另一分支的学历、余额、NPC同意|

## 四、正式Schema Diff审批时必须提供的交付物（本轮没有实施）
1. 新旧字段映射表、必填/可空/版本策略、唯一键、外键、枚举兼容、拒绝/冲正记录方案和业务事务边界。
2. 回滚与旧档保全报告：原75 ACT、120天赋、30挑战、8评分、44天赋/11挑战运行绑定、历史和既有成果均不改。
3. 浏览器IndexedDB真实配额与故障恢复`BR-07`验收，不可以SQLite隔离测试替代。
4. D08通过GATE-Q01~14以及P2-S01~06的实际执行证据，提交用户审批并单独授权运行。
5. 历史1977`OP_CN_1977_01`继续`DISABLED`，未经另批不得创建可执行的正式历史机会。

**所有12项Diff仍PROPOSED/SCHEMA_PROPOSAL_ONLY，测试NOT_RUN；正式Schema与Codex开发任务均未启动。**

## V0.3 CORE原则已批、D04/D06 Schema仍未批准（2026-12-13）
用户已批准五项CORE最小技术产品合同原则：唯一人生状态与分支（CORE-01）；统一时间与原子事务（CORE-02）；工资实付由economy唯一写现金且旧新版隔离（CORE-03）；教育招聘赛前机会预锁（CORE-04）；旧档保护、恢复及真实回执因果（CORE-05）。**这只改变“产品合同原则”状态，不改变本文件任何字段/handler的Schema提案状态。**
核心映射：CORE-01→DIFF-09/10；CORE-02→DIFF-07/09；CORE-03→DIFF-05/09；CORE-04→DIFF-01/02/03/04/11；CORE-05→DIFF-08/09/10。DIFF-06 NPC定向同意及DIFF-12健康仍为独立未批细则。逐ID见`27_CORE-D04-D06最小Schema差异逐项审批矩阵_V0.1.csv`、`30_CORE-01至05正式合同原则审批台账_V0.2.csv`。
**正式Schema继续SCHEMA_PROPOSAL_ONLY**，`snapshot.schema.json`、`validate.py`、数据库、事务代码、迁移均未获批准。本次未新增Codex任务；P2-C01~12及P2-PAR01~10仍PROPOSED、`OP_CN_1977_01=DISABLED`、CORE-Q14项均NOT_RUN。
