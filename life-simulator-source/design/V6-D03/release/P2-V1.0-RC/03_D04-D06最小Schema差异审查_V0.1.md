# V6-D03 P2｜D04/D06最小数据与事件接口审查 V0.1
**状态：SCHEMA_PROPOSAL_ONLY / NOT_MIGRATED / NOT_TESTED**。权威现状以D04-A `01_实体与字段字典.md`和`03_行动与行为证据协议.md`为准；本文件中的结构不是已存在的生产字段。
|P2业务事实|D04-A已有数据|必须评审的差异提案|唯一写入源|未解决风险|
|---|---|---|---|---|
|创建/年龄/地区|persons,households,meta,history|出生精度、初始来源、游戏区域版本|person/world|年龄只是年份差；GDD七步不能被缩掉|
|教育机会和小游戏|education.stages,receipts,growth|opportunities、challengeInstance、资格/分数/席位预锁定版本|world/opportunity/challenge/education|meta.mode目前仅FICTIONAL-QA-ONLY，历史机会禁用|
|学历与毕业|education.credential,evidence|学习周期有效性和毕业回执引用|education/growth|录取≠学位；旧档学历须保留|
|NPC意愿与家庭援助|npcs.goal/nextTick,relations.consent,accounts|具体用途/金额/有效期与同意回执|npc/relations + economy|原consent=yes不是任意通用转账许可|
|合同/履约/工资|contracts.startReceipt/amountDue/paid,accounts,journal|obligations统一义务、应收应付与结算实例|career + economy|工资应付不等于个人现金，欠薪不能被清零|
|统一时间和健康实践|meta.clockCursor,receipts.time,practices,evidence|periodPlans/timeReservations以及可信T014/T080子类型|time + growth + health|计划不等于已执行、跨年不得重复扣时间|
|长期因果/回忆|receipts.parentId,causal,memoir|receiptSources多父真因果、只读memoir投影|D06 + memoir|单父链接不足以表达共同促发，不可用AI瞎写因果|
|平行人生|meta.lifeId,rngState,migration|originSnapshotRef、分支来源、独立RNG身份|life coordinator+D07|旧档与两人生资产/学历绝不能串账|
|事务/存储|meta.revision,rngState,receipts,journal|幂等业务实例、失败/冲正持久方案、quota恢复|D04协调器|BR-07未放行；原schema enum有限|
## 首发数据事务顺序（示意契约，不是API）
`intent → validate actor/age/era/consent/time/funds → lock opportunity criteria → trusted action/mini-game result → single transaction(snapshot,journal,receipt,evidence,RNG,revision) → D06 causal/outbox → UI confirmed view`。
拒绝或失败的未完成操作不得伪装为成功回执；已真实履约或支付的事件不能因用户改变年度计划而被擦除。重复`commandId/actionInstanceId`应返回同源结果，不二次发薪/授学位/扣时间。
## 首发不需要的高复杂度Schema
多家企业多人治理、详细继承顺序、全面医疗档案、未来100年宏观预测可按后期独立设计。**不需要它们不代表允许删除已有债务、事件或旧档。**
## 唯一发布门槛
D04 schema diff审批→trusted handlers与事务验证→BR-07浏览器耐久及迁移回退→D05页面/输入门控→D06 E0~E5因果→D08端到端人生测试→用户明确生产启用批准。全未执行本稿新测试。


## V0.2  GATE-S01—S04结构批准后的D04/D06接口映射（2026-12-12）
**产品结构层四项已批，数据字段与Schema仍全部`SCHEMA_PROPOSAL_ONLY`。**
|已批结构|D04已有权威数据/候选差异|D06及执行责任|不得推断|
|---|---|---|---|
|GATE-S01 统一机会|既有`education.stages`、`contracts`、`receipts`；候选`opportunities/challengeInstance`|opportunity只负责机会与资格来源；education、career分别提交真实入学/入职|不凭offer自动授学历/工资|
|GATE-S02 挑战前锁定|候选`lockedCriteriaVersion/eligibilitySnapshotRef/seatOrVacancyRef/thresholdVersion/rankingTermsRef`|挑战实例与机会事前公开条款相连，回执证明所用版本|既有`meta.mode`只支持FICTIONAL-QA-ONLY；无正式历史开放权限|
|GATE-S03 条件性机会|候选`decisionReceiptId/acceptanceReceiptId/enrollEvidenceId/startReceiptId/payableRef`|教育完成学制才毕业；职业工作真实履约才应付，economy实付才增现金|候补不等于录取，录取不等于毕业，入职不等于实收|
|GATE-S04 可信回执与幂等|既有`meta.revision/rngState`、`receipts.commandId/actionInstanceId/parentId`、`journal`；候选多源`receiptSources`及NPC目的性同意|D06记录已发生事件的因果，UI/AI不能写成功回执；重复操作只返回原结果|单个`parentId`不等于多源因果已实现；现有`relations.consent`不等于通用授权|

D04差异仍需独立schema diff、迁移、事务原子/回滚、BR-07浏览器存储恢复、D08正负向测试、用户许可。**没有修改正式Schema、数据库、验证器、代码或旧档**。GATE-Q01~14全部NOT_RUN；P2-C01~12、P2-PAR01~10全部PROPOSED；1977`OP_CN_1977_01`仍DISABLED。权威审批表见`12_GATE-S01-S04_正式审批台账_V0.2.csv`。
