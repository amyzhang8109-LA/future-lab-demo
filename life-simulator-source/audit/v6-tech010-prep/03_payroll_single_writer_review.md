# B · 工资路径与实测风险

同一人生 L、同一原始工资期间 P 如接入两条路径会双发。现有游戏与隔离实验分别运行，未观察到正式游戏已经跨引擎双发。

```text
L/P ┬ life.html:21587 settleOneYear → syncSalaryToYear
    │ → 成年且 salaryYear>0 时 :21602 life.cash += round(salaryYear) → recordMoney
    └ TECH008/server.py:67 submit → :27 perform → TECH007/lab.py:apply
      → work → accrue 按 task 记应付 → :70 pay → :73 transfer
      → 雇主减少、个人增加、paid 累加、journal 与快照提交
```

D04 validate.py 核对付款双方、任职早于付款、分录合计等于 paid 且不超过应付。TECH007.execute 有 instance 唯一约束，TECH008直接调用 apply，未经过该约束。TECH008 的 (life,cmd) 能防同命令重放。

**实际 FAIL**：test_existing_pay_replay 通过真实隔离三消、接受、报到、履约、应付100，先付40再跨年，换命令重送同 task、同金额。现金340→380，欠薪60→20，防重预期为原快照不变。输入没有分期身份，第二次在当前模型也可解释为合法分期。对同笔重试无法保证幂等。只按金额或整个期间去重会误杀合法分期。

**唯一推荐方案**：新人生创建时锁定 rulesVersion + payrollMode，旧局沿用 legacy_annual，新局仅 verified_payment。版本不明拒绝工资写入并保留只读预览。职业签履约和应付，经济按 (lifeId,obligationId,原始期间,受信分期ID) 唯一入账；跨年不重算期间。换命令同分期返回原回执，载荷冲突拒绝，另一期需明确批准且余额足够。test_unique_payment 只验证候选索引。旧局跨期切换、未清债务和历史年薪缺失凭证均 BLOCKED。回滚冻结新发放并读取原版本，已付记录不重播。
