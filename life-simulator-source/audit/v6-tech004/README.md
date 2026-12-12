# V6-TECH-004 联合审核 · 技术侧先行记录

基线 83053af47ee13bbb2873ec1a4754ce75136a61b5。本次没有取得 V6-D03-B 压缩包的可读字节。当前附件目录的《第二批.zip》含 causal_patches.json 和旧版 test_vectors.json，属于 V5.1。以下为现有实现的独立核对，尚不能签署第二批联合验收。

## 已核实的差异和风险

120项旧侧候选映射逐项见天赋旧侧映射.csv。44项已有绑定，76项未启用。dualBonusGroups 取每个叠加组的最高有效值，再走旧上限。新增 ACT 标签适配必须复用这次计算，不能把新旧两个计算结果相加。建议按人生、行动实例、天赋效果及阶段记录去重键。dualSettle 当前以年度桶内 action 与 id 去重，同一来源被不同适配器或跨年重放仍需单独验证。32条建议移除必须逐条检查是否触及已有绑定、旧档觉醒及成长证据；现阶段未批准任何移除。

7项 acquired 在原数据中均为 draw_eligible=false、hidden_eligible=true；dualDraftFor 与 dualPlan 均额外排除 acquired，所以实际不会进入出生或隐藏抽取池。后天成长另走 dualSettle 的证据累计。反思、战略、规划、成人学习标签共涉及5项，目前没有相应子类型。高度自律与健康意识共用 habit，年度学习会提供这个标签；学习记录能否证明健康行为尤其需要产品复核。后天特质.csv 保留原始标志，对应运行过滤优先于配置标志。

30项挑战中11项有旧绑定，19项欠缺。性格挑战与子类型.csv 给出对应标签、实际子类型及候选 ACT。dualSettle 按标签增 progress；同标签活动不一定完成了指定的改善行为。应验证实际行为、年龄、独立成功回执与主体，NPC 的经历不能计入玩家。经济成本应引用原凭证，时间跨度应从实际提交年份推导。

## 教育权威状态与处理器

下表均为 prototypes/tech003/engine.py 的虚构审批实验，仅 execute 可持久化，apply 分发动作。正式史料、地方报名窗口、年龄基准、学制、就业分配条件均待核验。

|阶段|命令与权威状态|证据或缺口|
|---|---|---|
|报名|register → registered|检查资格与有效期，个人账户支付报名费|
|初选|未实现|exam 是考试并生成 passed/failed；两者语义不能共用|
|录取|offer → offered|引用通过的考试回执，最高学历不变|
|报到|report → reported|更新阶段及家庭支付凭证|
|在读|study → studying；advance 增加 yearsStudied|年度提交后进度才增加|
|毕业|graduate → graduated|核实实验学时后更新 credential|
|就业|hire → job|检查当前资格，实际发薪由之后的 advance 处理；实验岗位未覆盖历史分配|

## 测试与待交付

重跑 node tests/rectification_bindings.js；在 prototypes/tech003 下重跑 python -m unittest -v verify test_migration 和 python browser_test.py。原始输出分别在 bindings.txt、education.txt。六项测试及双标签页验证通过。这些结果属于旧侧与 TECH-003；本批585项契约目前已对照0项、已执行0项。

七模块的实际文件名、32条原始关系、585个测试ID及断言尚待取得原包。取得后以原规则ID、数据ID、主体、行动和子类型、处理器、状态字段、测试ID、前置状态、可观察断言、阻塞依据逐条关联；分开统计数据检查、负向门控、正向业务与正式启用。
