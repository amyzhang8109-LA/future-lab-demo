# 任务二 · 最小差异（提案）

现有字段锚点来自 design/V6-D04/snapshot.schema.json；“原型”指实际处理器的私有字段。下表中的建议均需正式Schema/处理器批准，现有S01～04及六项P0已批原则继续有效。产品列仅列具体实施尚待决定的内容。Q编号见 P2-RC/20；相关既有测试不等于正式Q验收。

|接口 / 状态|实际字段、权威处理器与复用边界|最小建议及所有者|旧档影响与产品待批项|证据、阻塞|
|---|---|---|---|---|
|1 机会与挑战前锁定 PARTIAL|education.opportunityId、receipts.actionInstanceId/stage；TECH008 ChallengeGate.start 保存 seed/configVersion/level，step 才检查 qualified 和有效期。可以复用实例键和回放。|机会发行器在开局前写 opportunityInstance、issuerId、eligibilitySnapshotRef、termsVersion；结束时区分锁定条件与允许复核的失效条件。|旧档没有快照时保留已有结果，不补造已审资格。待批出生精度、资格与条款版本。|TECH008.test_eligibility 是结算时防护；Q01/Q03/Q04尚缺锁定时点验证。|
|2 席位与岗位 PARTIAL|TECH008.server.initial 预置 schoolSeat、vacancy，有 era/until/consent/available，test_school_own_seat 分离两者。D04 companies.ownerId 不足以表示发行资格。|发行器提供 capacityRef、issuer、数量、预留实例与到期回执，按公开排名或保留席位兑现；挑战不直接造容量。|旧学校名或单位名不推断存在席位。待批学校/岗位类型、容量及候补条款。|Q03–05/Q09；缺并发锁位及同一剩余名额的竞争测试。|
|3 成绩与机会 PARTIAL|ChallengeGate.step 写 rawScore、normalizedScore、outcome、commitReceiptId，再生成 offer_eligible。D04 evidence.receiptId 可复用作来源。|challenge只签 scoredResultRef，学校/单位用已锁条款签 decisionReceiptId，分别去重，留失败解释。|旧成绩只读，不反算offer。待批各玩法分数与映射。|TECH008.test_school/test_finish_replay；缺正式签发权限和公开排名候补，Q04/Q05。|
|4 教育履约 PARTIAL|education.stages/credential；TECH003.engine.apply 和 TECH005.school_apply 隔离阶段，V5.2 的 v52EnrollmentChoices、v52FinishEducation 处理旧在校流程。|教育处理器为初选、录取、报到、实际学习周期、毕业分别签回执，毕业校验完整周期；初选引用公开条款。|历史学历保留原值，来源标 legacy，未知学程不能补发成长。待批学程、地方资格及中断规则。|TECH003迁移、v52_path_a；Q06–08跨同一P2人生未跑。|
|5 岗位与工资 PARTIAL|contracts.startReceipt/amountDue/paid、journal.receiptId；TECH007.apply 按 task 记应付，pay 对 employer/person 双边过账，TECH008.perform 桥接。|增加 offerReceiptRef、workPeriodRef、obligationId、settlementKey；职业签实际工作，经济签实付；停用并行工资写入须另案。|既有工资余额作期初，不回填过往欠薪。待批工资周期、支付及拖欠细则。|TECH008.test_career、TECH007.test_05，Q10–12；缺旧年度入口双算验收。|
|6 NPC授权、付款与时间 PARTIAL|relations.consent、npcs.goal、practices.start/end；TECH007.apply:partner 按意愿和余额作决定，loan 使用 familyConsent；work 仅按年挡同类任务。|NPC签双主体、purpose/scope/amount/expiry；经济验证授权再转款；统一时钟写 reservation/consumedReceipt，拒绝跨学习工作照护重叠。|旧好感、布尔同意不折算授权或剩余额度。待批额度、撤回、时间预算。|TECH007.test_08/09/13；Q13/Q14 未证明定向借款和全域互斥。|
|7 多来源因果与回忆 PARTIAL|receipts.parentId、causal.sourceReceiptId、memoir.sourceReceiptId；TECH008.submit 实际写 sources[]，TECH007 的 parent 记录顺序。|D06写 typed receiptSources（来源人生、实例、规则版本），只读投影生成回忆；同一来源可支持多个后果，不得重执行源行动。|旧单源原样标识，缺边留空。待批回响触发及可见性。|TECH008.test_career、旧 deep3Echo；正式外键、环路、跨人生引用和读侧去重待验。|
|8 人生隔离与跨年幂等 PARTIAL|meta.lifeId/revision/rngState，receipts.commandId/actionInstanceId；TECH008.submit 的 commands 主键(life,id)含请求摘要语义，TECH007.execute 每库一生并对 instance 唯一。|协调器统一 lifeId＋业务实例唯一约束，保存 commandDigest、终态结果；重放查回执在版本检查之前。|旧动作无实例号不得凭空生成可执行键；需版本命名空间。待批跨年及分叉继承策略。|TECH003重放、TECH008.test_finish_replay；Q12跨年换命令重付及跨人生键碰撞需明确验收。|
|9 备份、冲正与恢复 PARTIAL|migration.originalRef/originalSHA256；TECH006.store.preview/backup + 单IDB事务；TECH003.legacy_projection 只读，TECH008.submit 有提交前故障回滚。|区分失败回滚与已提交业务冲正；后者新增 reversalOf、原因、独立授权及反向分录。分叉留 originSnapshotRef，不覆盖原件。|未识别版本只读；冲正不得删除旧流水，备份须可独立导出。待批冲正权限及迁移路线。|TECH003.test_migration、TECH008.test_idempotence_fault；正式冲正 MISSING，BR-07、跨设备恢复未验。|
|10 史实与QA隔离 BLOCKED_BY_APPROVAL（正式启用）|D04 meta.mode 限 FICTIONAL-QA-ONLY、history.enabled=false；TECH005.school_apply 校验 approval.id；TECH008.initial 使用1986虚构机会。|保留独立 mode 和发行来源；候选 eraProvenanceClass、reviewedOpportunityFlag、configVersion 须由受信配置注入。宏观背景可展示。|旧历史事件ID与旧许可不变；虚构QA回执不得迁入正式历史。待批1977当地适用资格、资料和运行许可。|D04合同测试、TECH003未知资格拒绝；Q01/Q02正式入口保持关闭。|

补充覆盖 RC/17 的 DIFF-12：persons.health、practices、growth.evidenceIds 可承接已完成实践；TECH005.growth_apply 的同主体、子型和去重门控可借鉴。健康事件/行为子型字段仍属提案；既有T080及旧概率原样保留。DIFF-10 的分叉、DIFF-07 的共享时间分别纳入上表第9、6项。
