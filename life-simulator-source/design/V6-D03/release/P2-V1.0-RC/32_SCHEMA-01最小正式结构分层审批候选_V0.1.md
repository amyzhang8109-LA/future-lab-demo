# V6-D04/D06-SCHEMA-01｜最小正式数据结构技术审批候选 V0.1
**文档日期：2026-12-13。审批状态：SCHEMA_PROPOSAL_ONLY／NOT_AUTHORIZED／NOT_IMPLEMENTED／NOT_TESTED。**
**来源**：已批准CORE-01—05《30》及《31》；D04-A实际`snapshot.schema.json`（当前schemaVersion const=`6.0-draft1`）、`validate.py`、`01_实体与字段字典.md`、`02_关系与主外键.md`、`03_行动与行为证据协议.md`；TECH009《01》《03》《07》。**本稿供审批，未更改上述文件**。

## 0. 为什么现在不能直接让Codex改Schema
现有D04-A`meta.mode`只有`FICTIONAL-QA-ONLY`，history.enabled固定false；meta有lifeId/revision/clockCursor/rngState；relations.consent只有yes/no/unknown，receipts.parentId单父；contracts.amountDue/paid与journal salary已有字段；Schema对象均additionalProperties=false，**任何新增字段直接写入现有快照都会触发验证失败**。所以需先单独批准新版本标识、字段、旧版读取与事务协调器，不能在现有6.0-draft1中偷增字段。候选新版本标签`6.0-p2-draft2`仅提案，不是已注册正式Schema。

## 1. 分层方案与单一写权
- `D04 snapshot`：保存权威事实；`D06`：从已提交可信回执生成因果关系/回忆投影，不能直接制造付款、学历或人生状态。
- `life coordinator`是唯一更新lifeId/revision/clockCursor/rngState与原子commit的总控；`time`唯一签发已消耗时间；`economy`唯一签发现金实收分录；`opportunity`唯一签发经资格与席位锁定的机会；`career`只签工作履约/应付义务；`education`独立签报到、学程与毕业；`npc/relations`签定向同意。所有领域写权仅通过coordinator提交。
- 业务事务顺序**候选**：命令摘要与同人生/业务去重→版本/主体与权限→资格/授权/时间/资金/容量→生成领域变更草稿→同事务提交状态、资金日志、真实回执、RNG、revision、outbox→D06消费已提交事实。重复同一业务实例不允许仅通过换commandId重新消费。
- 原GDD年度八步是玩法流程；不等于TIME_POINT=8，也不强加合成12点模型。

## 2. 最小字段候选与设计边界
逐字段类型/可空/唯一键/来源/迁移责任见《33_SCHEMA-01逐字段候选与权威规则_V0.1.csv》。重点提案：
1. **CORE-01**：保留已有`meta.lifeId/revision/rngState/clockCursor`，新增`originSnapshotRef`及可区分出生日期精度的属性；分支新lifeId，不共享可变账本；历史未知日期不补造。
2. **CORE-02**：新增`commandDigest`、以lifeId+业务主体+周期+实例为范围的`businessInstanceKey`；timeReservations有状态/拥有者/区间/源回执；仅已完成且可核验活动消耗预算。
3. **CORE-03**：`workPeriodRef`、`obligationId`、`settlementKey`、`paymentReceiptId`、`payrollMode`；新工资写现金统一由economy；旧年薪入账历史保持旧模式，绝不可重复支付。
4. **CORE-04**：`opportunityInstances`、`issuerId`、`eligibilitySnapshotRef`、`termsVersion`、`capacityRef`、`scoredResultRef`、`decisionReceiptId`；强制挑战前锁定，名额并发、释放及候补须独立可验证。
5. **CORE-05/D06**：`receiptSources` typed来源边、`reversalOf`追加冲正引用、`recoveryCheckpointRef`、`memoirVisibility`；D06的多源回忆只读，不允许AI生成的故事直接变成业务事实。

## 3. 必须避免的结构性错误
- **唯一键与范围**：命令幂等建议(lifeId,commandId,canonicalDigest)，业务结算建议(lifeId,domain,subjectId,periodId,businessInstanceKey)，跨年不重置；精确持久键选择待技术审批。收入实付需双边账户资金守恒，合同应付非现金。
- **名额一致性**：同一最后席位、两个并发挑战只能兑现一次。预锁方式与到期释放必须在正式数值/候补算法批准后实现；技术合同原则不代替具体容量审批。
- **旧模式隔离**：旧`life.html:settleOneYear`自动发薪与未来经济pay不能同时作用于同一新局工资期间。不能直接删老逻辑，应先定义按rulesVersion/payrollMode隔离与可恢复切换。
- **新增实体必须可定位来源**：所有快照实体id非空，外键存在、同人生、回执已提交、未越权；D06避免自环/循环/跨人生借据和回忆重复触发。
- **失败与冲正分离**：未commit则完整回滚；已付款不能删除旧journal或重写曾有的回执，应通过另获授权的冲正交易追加事实。
- **权限边界**：AI/UI只提交意图，不可签sourceHandler、NPC同意、发行资格或写现金。

## 4. 分开审批的五个SCHEMA-GATE（均PENDING）
|门槛|需明确批准|仍不得推定|
|---|---|---|
|SG-01 身份与版本|新schemaVersion、lifeId作用域、旧快照的只读/适配策略|旧档自动迁移、复制旧事实|
|SG-02 事务与时间|幂等键、命令冲突、时间预约/取消、提交回滚|合成12 TIME_POINT转正式规则|
|SG-03 工资与过账|work/obligation/pay的类型、唯一键、版本互斥与冲正|工资金额、结算周期、旧局切换授权|
|SG-04 机会|发行者身份、资格快照/锁位/条款版本、名额并发|1977招生资格、实际学校名额和分数|
|SG-05 D06/旧档|回执多源、时间与人生外键、回忆只读、恢复/冲正|BR-07已通过、正式旧档迁移|

每一项都需要附字段类型、required/nullable/enum、外键、索引、版本规则、迁移方案和负向测试；本文件和33字段候选仅用于进入这个审批流程。

## 5. 显性阻塞与发布门槛
- 已批准：SCOPE-01、GATE-S01—S04、六项P0业务边界、CORE-01—05产品技术合同原则。
- 仍PROPOSED：P2-C01—C12的全部状态机细则、P2-PAR01—PAR10及17项A/B/C合成数值、学校席位/职位与工资、NPC行为概率、时间具体量。
- `D04/D06 SCHEMA_PROPOSAL_ONLY`；`TECH-010/011 NOT_AUTHORIZED`；`OP_CN_1977_01 DISABLED`；`CORE-Q01~14 NOT_RUN`；`BR-07 NOT_VERIFIED`。
- 测试证据：TECH009的4隔离PASS与40正式P2 BLOCKED不算正式P2集成通过。
- 本稿没有修改`snapshot.schema.json`/`validate.py`/生产库/游戏/旧档/历史开关，也没有授权Codex正式实现。

**下一步**：由Codex执行仅限隔离校验的TECH-010-PREP任务，针对本稿生成可机器检验的字段类型/索引和与原D04-A不兼容性报告，并提交在`audit/v6-tech010-prep/`；之后产品/技术独立批准SG-01~05，才可给TECH-010正式开发任务。


## V0.2 TECH010-PREP实测补证（2026-12-13）
TECH010-PREP日志与代码确认原D04-A拒绝全部19组候选新增字段，26 PASS/1 FAIL为隔离结果，14项CORE正式验收仍BLOCKED。失败付款案例是“不同commandId、同task、支付同金额但无稳定付款分期身份”，既可能是重复尝试，也可能是合法再次清偿，故不能只以金额/任务号禁止第二次支付。应补**受信paymentInstanceId签发、经济义务余额与分期授权、(lifeId,obligationId,originalPeriod,paymentInstanceId)唯一键**，并保持旧工资系统与新pay互斥。新增`35_TECH-010-PREP审计验收与工资分期身份风险复核_V0.1.md`与`36_SG-01至03联合结构审批候选_V0.2.md`供进一步正式审批，所有Schema依旧SCHEMA_PROPOSAL_ONLY。


## V0.3 SG-01—03结构方向已批、字段Schema仍未批（2026-12-13）
用户批准`SG-01`人生身份与版本、`SG-02`统一事务/时间与跨年幂等、`SG-03`工资唯一写入与可信分期的**结构方向**，批准级别`APPROVED_SCHEMA_STRUCTURE_DIRECTION`。现行正式台账`37_SG01-03结构方向正式审批台账_V0.3.csv`和范围说明`38_SG01-03已批结构与双分期验收边界_V0.3.md`。
本文件此前“SG-01~05全部待批”现应解读为**字段与具体Schema方案仍待批**；SG-04/05结构方向依旧未批。`33`中的所有19组候选字段及版本标签`6.0-p2-draft2`仍`SCHEMA_PROPOSAL_ONLY`。工资同受信分期防重与合法新分期继续支付两项都属于未来必须实测的验收条件，不是已修复。正式Schema和运行处理器未获授权。
