# TECH009 · P2工程准备审计（任务一、二）

审计基线 5b359687ad5f04654c59127601620decb3abd1d7，分支 v6-rearchitecture。以下判断以 P2 首发整条玩家流程为对象。十个模块均有部分资产可复用，尚无证据证明同一人生已贯通七步创建、年度八步、教育或就业、跨年账务与回忆。局部实验与正式集成分层标记，不能据此换算产品完成百分比。

## 判定依据

- P2-V1.0-RC 的00、01、06、12、13、21、22界定批准范围。SCOPE-01、GATE-S01～04及六项P0业务边界已批准。P2-C01～12、P2-PAR01～10、正式Schema和生产处理器仍待批。15、17、18、20对应来源、差异、优先级和14个负向合同；23、24、25给出合成三档参数与纸面走查。纸面步骤不计入运行证据。
- D04 的01、02、03、07及 snapshot.schema.json、validate.py 为当前隔离数据契约。D03规则总控承接TECH005裁定；既有T014/T080运行绑定和试验中的新证据门控必须按版本区分。
- design/V6-D02 下有10份架构评估，包括时间、NPC、经济和UI。当前 design 下无独立 V6-D05、D06、D07、D08 发布目录。可查的相关材料分别包括 D02 的 UI组件化技术方案、D03-E/02 的因果提案、D04/05 的迁移设计、D03-D/01 的年度目标，以及 P2-RC/17 的联合差异。对应运行证据见下表；这些关联材料尚不能确定四份独立正式规格的最终版本。

## 任务一：逐模块差异

代码路径相对于 life-simulator-source；logs/ 中的同名日志含命令、退出码、原始输出。

|模块 / 状态|可复用的代码、入口与证据|距离首发的缺口|
|---|---|---|
|人物创建 PARTIAL · C01|life.html:26283 showCreationStep 校验年份、区域、年龄、家境、称呼；generateFamily、saveGame/loadGame 生成家人和保存。fix_creation_money、fix_save 验证幼儿家庭分账及存档。|当前向导限制0～3共四屏。GDD七步是年代、地域、人物、家庭、六选三、可选愿望、开局；尚缺七步到同一 lifeId、出生精度、家庭初态及来源回执的端到端验证。|
|年度 PARTIAL · C10–11|life.html:21587 settleOneYear → advanceYearCore，推进家人、职业及账务；fix_rng 的67项验证现有 RNG。TECH008.test_quiet_year 验证空年可推进。|年度开启、规划、主动行动、世界变化、重大决策、结算、回顾、未来伏笔的整年顺序及轻松/标准/深度三节奏同种子等价仍待验证；跨系统占时仲裁 MISSING。|
|教育 PARTIAL · C03–06|prototypes/tech003/engine.py:apply 处理报名、考试、offer、报到、学习、毕业及就业；audit/v6-tech005/fixtures.py:school_apply 增设 shortlist；path-a-runtime.js:v52Admission、v52FinishEducation 接旧引擎。见 TECH003、v52_path_a 和既有TECH005记录。|十二阶段 discover/apply/approved/prepare/exam/shortlist/admit/enroll/study/graduate/job_offer/employed 未在单一持久化状态机贯通。准备与发现证据、锁位排名、非升学就业资格及公开初选语义仍须对齐；正式1977机会 BLOCKED_BY_APPROVAL。|
|职业 PARTIAL · C06–08|prototypes/tech008/gate.py:ChallengeGate.step、server.py:perform 与 audit/v6-tech007/lab.py:apply；TECH008.test_career 验证从过线到真实工作。path-a-runtime.js:v52JobApplication/v52JobStarted 可复用原资格入口。|试验接受时将申请/报价/接受并入一个命令；空缺是预置对象。正式单位发行、历史资格和有效期绑定尚缺。|
|经济 PARTIAL · C08–09|lab.apply 的 loan/invest、accrue/pay 分别验证家庭借款、企业出资和工资；TECH007.test_05/09/10/14、TECH008.test_career 实测。|旧 life.html:21587 的年度结算直接将 salaryYear 加入现金。新处理器与此路径并存会重复入账；迁移前需确立期间工资唯一写入方。企业全业务不宜扩大为首发前置。|
|NPC PARTIAL · C09|deep3-runtime.js:deep3NpcSource/deep3RuleReview 使用真实状态变化生成候选；见 v51_deep3_vectors 原始逐行结果。lab.apply:partner 同意/拒绝见TECH007用例08/13。|fixture 的 familyConsent 布尔值不含双方、用途、期限或限额；定向同意、随后付款与共享时间尚未合为同一事实链。候选邀约不计已执行。|
|成长 PARTIAL · C02/C10|audit/v6-tech005/fixtures.py:growth_apply 按实际主体、行为子型及实例去重；既有 audit/v6-tech005/execution.txt。TECH008.test_career、test_memory 分开验证任务成长和训练证据。|原概率与旧绑定保留。T014履行自我承诺、T080实际健康实践的隔离证据门尚未在正式行动总线统一；普通备考不应满足两项门控。|
|因果 PARTIAL · C11–12|TECH008.server.submit 将 sources、cashDiff、输入和年落盘，test_career 验证支付→应付；deep3-runtime.js:deep3Echo 用既有条目构造回响；TECH007平行人生有跨年记录。|D04的单父字段不足以承载资格、成绩、授权等多来源；时间相邻不能证明因果。跨年付款重放与人生回忆读侧还缺同一集成验收。|
|存档 PARTIAL · C01/C11–12|life.html:7861/8220 saveGame/loadGame，fix_save 70/70；TECH003的两项迁移测试；prototypes/tech006/store.js:commit/preview/backup 及既有 evidence/verified.txt。|各原型人生隔离策略不同。BR-07真实配额故障原证据为 NOT_VERIFIED；未在本轮重跑浏览器或验证真实旧档向P2写迁移。分支祖先快照与冲正处理缺失。|
|UI PARTIAL · C01/C04/C07/C12|life.html 的 showCreationStep/showChoices、fix_v3_ui 107/107；prototypes/tech008/app.js:render 和既有390/1440截图提供可操作面试及领薪入口。|原型使用独立服务和会话；同一局内创建→年度→教育/工作→回忆的P2玩家主流程 MISSING。D05正式页面契约 UNKNOWN。|

## 证据与范围

本次独立执行10条命令。Python 四套为 D04 19、TECH003含迁移6、TECH007 15、TECH008 16，共56个 unittest 均通过。另六个 Node 脚本均退出0；v51_deep3_vectors 内含局部或阻塞结果，退出0只表示脚本按预期完成。原有浏览器证据及 TECH005 的运行记录引用自基线，未重复计为本轮测试。14项 P0-Q 合同尚未按正式P2接口逐项执行，六个首发故事也未在正式栈运行。

建议依赖顺序：先审统一机会、席位和资格快照，再审时间及履约→工资的唯一写入边界，随后审NPC授权和D06来源边，最后验收同一人生的跨年重放、分支和旧档只读恢复。正式变更须经过对应产品合同及Schema审批。
