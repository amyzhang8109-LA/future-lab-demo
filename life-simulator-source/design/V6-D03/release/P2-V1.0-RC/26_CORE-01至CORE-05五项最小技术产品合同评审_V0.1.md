# V6-D03 P2｜CORE-01—CORE-05最小技术产品合同详细评审 V0.1
**状态：PRODUCT_TECHNICAL_CONTRACT_PROPOSED / NOT_APPROVED / NOT_IMPLEMENTED / NOT_TESTED。**
决策目的：基于TECH-009的实际代码审计，供产品负责人和架构师对**唯一权威、事务与资金、机会锁定、存档保护**作五项独立裁定。**用户采用方案A仅授权评审，不是批准本稿**。不修改正式Schema/validator、游戏引擎、存档、历史开关或Codex任务。
参照：`audit/v6-tech009/01_existing_code_audit.md`、`03_d04_d06_schema_diff_proposal.md`、`06_p2_implementation_roadmap.md`、`07_risks_and_approval_requests.md`、D04-A字段字典/主外键/行为证据协议；已批准SCOPE-01、GATE-S01~04及P0六项业务边界。

## CORE-01｜唯一人生状态、主体、分支和RNG
**拟议合同**：每个可运行人生由唯一`lifeId`界定；同一人生内人物/家人/NPC本体、账户和业务回执通过持续ID关联。一个受信生命周期协调器拥有`meta.lifeId`、`revision`、`clockCursor`及`rngState`的提交权；教育、工作、NPC等只能在授权事务内提出领域状态变更，不能自行另造人物时间/RNG。人生分支应显式记录来源快照及新分支身份，不共享可变账户/回执。
- **现有事实**：D04-A已存在meta上述字段和accounts的`ownerType/ownerId`；TECH009指出旧`life.html`创建向导实际是4屏，GDD规定七步人物创建；各原型存档策略不一致。
- **建议契约而非现有字段**：`originSnapshotRef`、`branchCreationReceiptRef`、`birthPrecision`、`originConfigVersion`，均需另审Schema与旧档兼容。出生年不等于确切生日。
- **必须保留**：GDD七步创建、原120天赋/30挑战/75 ACT/8评分及旧档原所有权；不能把页面四屏等同七项内容全部完成。
- **拒绝条件**：跨lifeId读写、没有来源的新增期初余额、没有合法起点的复制学历/关系、不同分支共享可变RNG。
- **验收候选**：同源两局分别运行后资产、RNG、回执独立；回档不改变原件；玩家从七步得到可重建且来源明确的起点；依赖TECH-010正式实施批准。

## CORE-02｜统一时间、行动事务及重放顺序
**拟议合同**：原GDD年度八步是玩家操作流程，不是8个资源点。每年时间额度、任务区间、预约/取消/完成须由**唯一time authority**校验；计划与预约不等于完成，已完成真实行动的时间及回执不可通过修改计划抹除。D04协调器依次：查重复业务实例/请求摘要→验证版本及参与者→资格/授权/时间/资金→受信领域处理器→同事务提交人物+回执+资金分录+RNG+revision+outbox→D06只读/因果处理。
- **现有事实**：D04-A已存在`receipts.commandId/actionInstanceId/expectedRevision`、`meta.clockCursor/revision/rngState`及`practices.start/end`；TECH009仅通过同一年重复工作门控，不代表学习/照护/工作跨域仲裁已实现。
- **建议字段**：`timeReservations`、`periodBudget`、`consumedTimeReceiptRef`、`commandDigest`、`businessInstanceKey`及拒绝诊断持久化，均为SCHEMA_PROPOSAL_ONLY。
- **幂等精义**：完全相同的命令与业务实例重放返回原已提交结果，内容冲突拒绝；跨年度不可通过换`commandId`对同一业务`period+actor+contract+action`再次结算。发生支付/真实履约后的取消须走独立合法冲正流程。
- **待产品定稿**：时间单位和工作周期、预约过期/撤回/重排语义，仍PROPOSED；不能从合成12个TIME_POINT直接导入正式时间。
- **验收候选**：同年工作/照护不超卖；冲突拒绝无副作用；故障回滚账户/RNG/版本一致；跨年重复结算不产生重复结果；年度三种操作节奏不更改真实行动效果。

## CORE-03｜工资唯一写入权及旧/新结算隔离
**拟议合同（建议优先裁定）**：职业/工作域只记录有效在岗、已完成工作周期和工资应付义务；**economy域唯一拥有现金到账写入权**，以可复核双边`journal`分录变更雇主和个人账户。欠薪余额可追溯且不因跨年自动消失；`payable`与`paid`严格分离。
- **实质冲突**：TECH009定位`life.html:settleOneYear`直接把`salaryYear`加入现金，同时TECH007/008隔离处理器在`pay`时入账。两个入口若并存，可能重复发薪。此冲突尚未正式消除。
- **新旧隔离建议**：按`lifeId+rulesVersion+payrollMode`等受信版本门控，**一个工资期间只允许一个现金结算源**。老存档保留旧工资路径及历史现金，不静默重算/迁移；经独立批准切入新模式的局才使用唯一经济结算域。不可简单全局禁用旧入口。
- **建议字段**：`workPeriodRef`、`obligationId`、`settlementKey`、`paymentReceiptId`、`payrollMode`候选；正式enum及版本策略另审。
- **验收候选**：无实际工作不应付；应付不增现金；部分发薪保留欠款；支付重复、年度重放和不同命令重送均只记一次；同一期旧/新工资只有一处现金入账；交易回滚与冲正有独立来源。
- **阻塞**：工资周期、真实薪资/生活成本以及C08状态细则尚待批；TECH009测试只证明隔离pay重复命令，不证明旧年度与新pay双通道已通过。

## CORE-04｜学校/岗位机会发行、资格/名额锁定与公开承诺
**拟议合同**：world/opportunity受信模块发布并锁定有来源/时代/地区、发行者、资格快照、容量/岗位空缺、公开成绩/排序/候补条款、期限及配置版本的机会实例；challenge只产生受信成绩；education/career分别根据**挑战前已经公布的承诺**发行条件性结果。接受、报到、在读、毕业或录用、到岗、工作、发薪后续独立。
- **已有技术事实**：TECH008`ChallengeGate.start`有seed/configVersion，`step`仍检查qualified及有效期；原型学校席位和岗位是预置对象，尚缺挑战前并发名额锁定。D04-A`education.opportunityId`存在，但`opportunityInstances`等不是正式字段。
- **关键并发冲突**：容量被多人/多实例竞争时，预留与公布排名规则必须一致；不能先承诺“达线必录”再以暗箱抽签拒绝。需要明确预留、释放、过期、候补、撤回和发行者权限，当前都不是已批准细则。
- **历史隔离**：`meta.mode=FICTIONAL-QA-ONLY`、`history.enabled=false`，`OP_CN_1977_01=DISABLED`。1977高考恢复的背景可叙述，但人物真实报名/录取/入学绝不因此开放；虚构QA成绩/名额不可迁作史实。
- **验收候选**：同一最后席位不能被两个实例兑现；无资格不参加真实挑战；挑战结果不直接发学位/工资；候补/失效可解释，非升学路线保持可玩。

## CORE-05｜存档兼容、失败恢复、冲正和多来源因果
**拟议合同**：原存档只读备份和哈希保护先于任何迁移；未知版本只读或拒绝升级；D04快照及`receipts`、`journal`为真实事实来源，D06只消费已提交源事件生成因果/回忆投影，不能由AI凭叙事修改事实。新人生分支需独立lifeId/RNG/可变账本；多来源因果引用均需同人生合法回执并禁止环。
- **现状**：D04已有`migration.originalRef/originalSHA256`、`receipts.parentId`单父与`memoir.sourceReceiptId`单源；TECH006已有IndexedDB原型但**BR-07配额失败恢复仍NOT_VERIFIED**；TECH009确认旧存档向正式P2写迁移未测试。
- **建议字段**：`originSnapshotRef`、`receiptSources`（含source type/source lifeId/规则版本）、`reversalOf`、`migrationVersion`、`recoveryCheckpointRef`、`memoirVisibility`；全部未批准。
- **失败与冲正必须分开**：事务未提交时全量回滚；真实已提交资金或学习事实需要授权追加冲正，不能删除原`journal/receipts`来修正。
- **验收候选**：旧存档哈希保持、读档旧资产保留、quota失败可恢复、浏览器跨标签并发正确、孤立/循环/跨lifeId因果拒绝、回忆只读且不重复触发事件。
- **阻塞**：BR-07、D07正式迁移与D06完整规格、来源字段/枚举/旧档兼容及P2-S06端到端测试均待单独批准。

## 跨合同统一事务与单一权威表（建议）
|事实|唯一权威写入方|其他模块权限|不能发生|
|---|---|---|---|
|lifeId/RNG/revision/年度游标|life coordinator/D04提交器|领域模块只提交操作意图和候选变更|两个模块各自推进年度和RNG|
|个人家庭企业账户现金|economy经D04事务提交|career出具工作与应付；NPC出具同意|旧年薪与新工资pay双重加现金|
|资格/名额/公开承诺|world/opportunity发行器|challenge仅提交成绩；教育/职业接受条件结果|后置秘密随机与无空位创建|
|独立学籍、毕业|education|opportunity提供机会，time提供已消耗时长|录取瞬间自动毕业|
|真实到岗及工作完成|career|economy仅读取应付依据|面试通过直接发薪|
|NPC同意及自主行为|npc/relations|economy校验同意后转款|好感度等于付款权限|
|时间占用与冲突|time|教育/职业/NPC提出预约和完成意图|全职学习工作照护重用同段时间|
|因果及回忆|D06根据已提交回执只读派生|UI/AI展示和解释|叙述文本变成事实/重复支付|

## 独立审批与交付门槛
- `CORE-01~05` **5/5 PRODUCT_TECHNICAL_CONTRACT_PROPOSED**，用户尚未批准任何一条；不表示将P2-C01~12整包批准。
- `P2-C01~12` 12/12 PROPOSED；`P2-PAR01~10` 10/10 PROPOSED，A/B/C数值BALANCING_DRAFT。D04/D06`SCHEMA_PROPOSAL_ONLY`；正式技术执行及TECH-010/011尚未授权。
- 先独立裁定CORE合同→单独批准最小Schema差异、权威Handler和版本化旧/新工资策略→TECH-010/011开发任务授权→隔离/浏览器真实验证→D08六首发故事→单独生产/历史开关批准。


## V0.2 2026-12-13用户正式裁定（最新状态）
用户已逐项明确批准`CORE-01`、`CORE-02`、`CORE-03`、`CORE-04`、`CORE-05`五项**最小技术产品合同原则**，当前均`APPROVED_PRODUCT_TECHNICAL_CONTRACT_PRINCIPLE`。上文`PROPOSED / NOT_APPROVED`属于V0.1起草历史。
现行权威审批见`30_CORE-01至05正式合同原则审批台账_V0.2.csv`与`31_CORE五项已批合同原则与Schema未批边界_V0.2.md`。**此批准不含**D04/D06字段/枚举/唯一键/处理器、P2-C01~12细则、P2-PAR01~10参数、TECH-010/011开发或1977历史机会；`CORE-Q01~14`仍NOT_RUN、`BR-07`未验证；不修改数据库、Schema、旧档和代码。
