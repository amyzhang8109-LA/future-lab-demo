# PARAM-01｜P2教育与职业关键参数逐项审查 V0.2

**状态：PARAMETER_REVIEW_PROPOSED / NOT_APPROVED / NO_RUNTIME_CHANGE。** SCOPE-01为已批首发范围，未批准具体参数或规则。本文件基于D03-B `08_1977升学与非升学三路径游戏化方案_V0.3.md`、`09_教育挑战与职业衔接_D04接口草案_V0.2.md`、D03-C `01_已批准产品原则与11个玩法契约.md`及D04-A字段字典。1977年历史锚点和拟议游戏资格严格分开。

## 一、分清三种决策：不能一次性打包批准
1. **Eligibility rules**：人物年龄精度、所在地、家庭资源、学校/岗位机会可得性、资格和窗口；在玩家进入挑战前形成快照。需产品与年代相容性审查。
2. **Balancing rules**：小游戏分数公式、关卡难度、学校层级、席位数量、学制、工资及物价、生活时间、NPC响应参数；需试玩与公平性对照。
3. **Engine release**：正式运行Schema、可信处理器、历史机会开关、旧档及浏览器持久化。仅凭产品审批不能获得运行许可。

## 二、教育优先审查表
|ID|玩家可见规则建议|后台必须保存的真实边界|所需来源/审查|具体值与状态|
|---|---|---|---|---|
|ED-PAR01 出生/年龄|1960出生人物1977仅能展示“按年份约17岁”；不显示已满某精确周岁|birthYear、birthPrecision、eligibilityBasis|A-P04；实际报名截止日期与出生月规则尚待查/游戏化定义|PROPOSED|
|ED-PAR02 1977机会窗口|得知恢复高考的消息，不代表角色立即合法报名|historicalClass、opportunityYear、regionBand、validWindowVersion|历史宏观锚点真实；具体地方报名与年龄资格未批准|PROPOSED;OP DISABLED|
|ED-PAR03 三条人生路线|报名考试、考试未遂/放弃继续生活、不报考直接发展均可继续|EXAM_ROUTE/WORK_AFTER_EXAM/WORK_FIRST（均候选命名）和带来源选择回执|EDU-P01批准方向；不改原教育12阶段|PROPOSED|
|ED-PAR04 学校名额与资格|挑战开始前明示“资格/席位/有效期/可获得的结果”|lockedCriteriaVersion、eligibilitySnapshotRef、seatOrAvailabilityRef、issuerId、expiresAt|EDU-P02/03及APPROVAL-01；不隐藏二次抽签，不凭高分创造校位|PROPOSED|
|ED-PAR05 考试小游戏|以数字逻辑为优先；其他模式仅公平校准后开放|challengeInstance、seed、scoringVersion、normalizedScore、evidenceReceipts|EDU-P03；原TECH008数字挑战仅设计参考|BALANCING_DRAFT|
|ED-PAR06 过线和候补|分数线事前固定；达到门槛只兑现预先承诺的“条件性机会/名额规则结果”|outcomeType、thresholdVersion、capacityVersion、decisionReceipt|禁止偷偷二次淘汰；必须可解释且可重放|BALANCING_DRAFT|
|ED-PAR07 入学时间学制|录取≠报到；入学后有年度校园事件，完成学制才有学历|enrollReceipt/studyPeriodReceipts/graduationEvidenceId|1977冬、1978春为宏观锚点，不是所有学校/个人入学保证|PROPOSED|
|ED-PAR08 费用和家庭支持|人物个人或家人都可能付费，NPC可以拒绝，未授权不扣款|ownerId、consentScope、paymentReceipt、timeReceipt|ERA_APPROXIMATION需单独审价格/支持范围|PROPOSED|
|ED-PAR09 落榜与非升学|不报考/落榜人物仍可寻找合法岗位，不自动获工资或奖励|education.stages持续留史、career资格独立核验|EDU-P01，不能将“没上大学”计为隐藏道德负分|PROPOSED|
|ED-PAR10 后续学习机会|保留以后符合规则的学习可能，但不能预先承诺哪年有再考机会|newOpportunityInstanceId、newVersion、newTimeCost|需要时代/本地机会窗口另行批准|PROPOSED|

**明确禁止**：将TECH005的测试分数73、2000年代夹具，或TECH008岗位试验65/45、80/60、90/75，转成1977学校的实际录取规则。这里不提供任何建议分数线或特定几年学制，因为尚无已批平衡依据。

## 三、1980年代职业、收入与NPC/时间联动
|ID|玩家规则建议|必须有的可信证据|待审参数|状态|
|---|---|---|---|---|
|JOB-PAR01 岗位池|年代相容岗位须区分毕业资格/学徒技能/培训经验；不升学可以持续发展|region+era+positionOpportunityId+qualificationVersion|岗位类别、资格清单与数量|PROPOSED|
|JOB-PAR02 面试/录用|小游戏高分产生公开承诺的offer或候补，不创造超限职位|lockedThreshold/issuerVacancy/offerReceipt|分数/难度/职位名额|BALANCING_DRAFT|
|JOB-PAR03 正式到岗|接受offer→合同生效→真正开始工作|acceptedOfferReceipt/startReceipt/contract|雇佣周期和合约范围|PROPOSED|
|JOB-PAR04 工资|完成真实工作→应付工资→支付→个人现金；欠薪保留|workReceipt/obligationId/paymentReceipt/accountOwner|薪酬档、付款频率、年代价格包|PROPOSED|
|NPC-PAR01 支持/拒绝|家人、朋友不因关系高便自动赠与、同意或推荐成功|independentConsentPurpose/amount/validity/responseReceipt|偏好权重、授权窗口、NPC响应频率|PROPOSED|
|TIME-PAR01 年度8步|同年学习、就业、家庭和照护共享时长；计划≠履约|periodBudget/reservations/fulfilledReceipt|时间最小粒度、活动耗时、冲突处理|PROPOSED|
|HEALTH-PAR01 基础健康|P2仅需基础精力/压力与已完成实践证据；不用医学级风险模拟|healthEvidence/ACT058专门子类、person状态|数值幅度、风险概率另审|PROPOSED|
|NARR-PAR01 人生回忆|按本分支真实回执写回忆、独立人生档|lifeId/sourceReceiptId/causalEvidence|回忆选取频率/隐私视图/随机源策略|PROPOSED|

## 四、测试设计及审批分级
- 案例A：低分、过线、无席位、已过期、拒绝报到、学制未完，分别应返回可解释结果且绝无“凭空学历”。
- 案例B：未上大学的人物先学技能再求职，不以道路标签强制压低价值。
- 案例C：offer未到岗与已到岗但欠薪不同；年内/跨年不得重复发薪。
- 案例D：父母NPC拒绝资助、朋友拒绝介绍、工作与照护时间冲突，均不允许自动变动他人财产/承诺。
- 所有上列案例**NOT_RUN**，所有规则数值**NOT_APPROVED**；正式历史`OP_CN_1977_01`仍`DISABLED`。
- 下次产品审批建议分两轮：第一轮只批准**参数锁定和业务门槛结构**，第二轮在实际试玩后批准**分数、学制、金额、时长等平衡值**。两轮都不等于Schema和Codex开发授权。
