# V6-TECH-010-PREP 产品/架构验收复核与P0风险裁定建议 V0.1
日期：2026-12-13。证据：GitHub提交`9e3ffa3561734c7ee5ed90e93ad92822b3ff75e7`、`audit/v6-tech010-prep/README.md`、`logs/run.txt`、`preflight.py`、`02_candidate_field_diff.csv`、`03_payroll_single_writer_review.md`、`04_transaction_opportunity_contract.md`、`05_causality_migration_gaps.md`、`06_preflight_test_matrix.csv`、`07_schema_gate_decision_requests.md`。
**本次验收建议：TECH-010-PREP = PREPARATION_DELIVERABLES_ACCEPTABLE_WITH_P0_BLOCKER；非正式Schema/TECH010批准。** 仓库远端提交比对基线`d6983a2be03616af15bba3a11f2b769f8e420cda`→最终`9e3ffa3561734c7ee5ed90e93ad92822b3ff75e7`为1个提交、10份新增文件，全部`audit/v6-tech010-prep/`，无本轮生产代码/Schema改动。

## 1 真实测试与证据边界
- 27个FICTIONAL_QA_ONLY隔离检查：26 PASS、1 FAIL，退出码1符合预期的风险暴露，不得涂改日志或报全绿。
- 19个字段PASS仅说明合成字段片段的局部格式可检验且现有D04-A`additionalProperties=false`会拒绝；不能证明完整版schemaVersion升级、跨域约束、迁移正确。
- CORE-Q01~14共14项BLOCKED/NOT_RUN；TECH009的4隔离PASS/40正式P2 BLOCKED不在本轮重计；TECH006 BR-07仍NOT_VERIFIED。
- 旧life.html按年直接加工资与TECH007/008按付款记账的**双通道风险是代码静态路径发现**，并非已经在生产新旧引擎并行运行中观测到双发。
- `test_existing_pay_replay`是TECH008原型支付路径的真实隔离失败：新commandId后同task再次支付40，余额由340到380。不能仅凭同一task、同一金额断言该付款一定非法；它也可能是第二次合法分期。失败准确说明**目前协议缺少可信付款分期实例身份，因此无法区分重试与合法新分期**。

## 2 风险优先级及分离责任
|风险ID|事实及结论|责任边界|放行条件|
|---|---|---|---|
|RISK-PAY-001|支付分期缺可信身份，跨命令重试与合法第二次付款无法区分|career签履约/应付；economy或经授权的付款编排方签**受信分期实例**及资金实付；D04原子持久化|相同paymentInstanceId换commandId返回原回执；不同且获授权分期可支付剩余义务；余额、次数与RNG一致|
|RISK-PAY-002|旧年度`salaryYear`现金增加与新pay写现金具有双写冲突|coordinator按life/rules版本选择互斥工资模式|同一life、相同期间不能两个模式都写现金；老局无静默变更|
|RISK-SCHEMA-001|当前`6.0-draft1`不接受19组候选字段|D04新版本单独定义，并验证旧版只读/原件保全|新版正负用例、旧快照拒写/可读、兼容验证|
|RISK-RECEIPT-001|新实体`receiptSources`无确定持久id，多域同一事务版本/回执次序未定|D04 commit权威负责全事务顺序；D06只读投影|唯一键/外键/因果DAG/同事务有序子序明确|
|RISK-SAVE-001|真实浏览器配额恢复BR-07仍未验证|D07/浏览器层独立验收|真实QuotaExceededError中断、重启、重试和备份恢复证据|

## 3 建议的产品/技术合同补充条款（均未获批准）
1. `paymentInstanceId`是经济权威签发的不可任意自声明的分期身份；配合`lifeId,obligationId,originalPeriod,paymentInstanceId`唯一键。旧命令同摘要重复返回原结果，不同载荷同命令拒绝；新命令同受信分期也必须拒绝二次结算或返回原回执。
2. 对一个obligation，`amountDue - sum(committed payments) >= current payment`；合法第二期支付不同实例、不能超过余额；受信授权失效或撤销后的行为按独立事务语义处理。
3. `payrollMode`按新局版本锁定，禁止旧年薪自动发放与新pay在同一人生/同一工资期并存；旧档沿用旧机制并原样保留历史现金。
4. 多回执事务建议由一次事务revision+稳定单调子序号排序，是否采用该形态需要技术审批；不能简单假设`revision=receipt数量`永远成立。
5. 新Schema版本`6.0-p2-draft2`为**候选标签**，非现有有效Schema；原D04-A schema/validator不改。

## 4 后续裁定建议
先对SG-01身份与版本、SG-02事务/时间/幂等、SG-03工资唯一写权与分期身份进行**结构层联合审议**；SG-04/05继续提案审查。即使批准SG结构，也应将正式字段类型/枚举/业务余额算法/生产实现和TECH-010/011授权视为独立门槛。不得启用`OP_CN_1977_01`，不得改变原GDD、75ACT、120天赋、30挑战、8评分、旧档。
