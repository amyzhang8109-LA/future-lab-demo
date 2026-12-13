# A · 真实结构与候选边界

design/V6-D04/snapshot.schema.json 使用 Draft 2020-12，21个顶层属性。meta.schemaVersion 固定 6.0-draft1，mode 仅 FICTIONAL-QA-ONLY，history.enabled 固定 false。validate.py:validate 首先执行 STRUCTURE.validate，之后按单个快照建立实体索引、校验回执、教育顺序、资金及行为证据。未注册的新版本也会被 const 拒绝。版本提案 6.0-p2-draft2 仍待审批。

|域|实际可沿用|缺口|
|---|---|---|
|身份|meta.lifeId、rulesVersion、revision、clockCursor、rngState；persons.birthYear|新增出生精度不能凭出生年生成日级证据；分支应引用不可变快照和新身份|
|命令|receipts.commandId、actionInstanceId、expectedRevision、stage、time|摘要、跨期业务键和预算尚缺。现版 revision 等于回执条数，跨域一命令多回执时需另定提交序号与子回执序号|
|工资|contracts.startReceipt/amountDue/paid，journal.receiptId/instrumentId，accounts.opening/closing|任职回执不证明工作周期已履约。单合同多期不能由一个可覆盖的 obligationId 表示|
|机会|education.opportunityId 当前指向 history；receipts.targetId 外键指 persons|学校或单位发行者须有独立类型及命名空间。缺名额、资格版本、锁定和成绩决策引用|
|因果/恢复|parentId、causal与memoir单一来源、migration.originalRef/originalSHA256|缺跨源、授权冲正和可验证的恢复点|

逐项注入内存副本，15组被既有对象拒绝，4组因 timeReservations、opportunityInstances（两组）、receiptSources 未在根对象声明而被拒绝。rankOrWaitlistTermsRef 在本次只验证独立扩展片段和父实体缺失。migration、memoir 空数组先补合法 QA 行再执行基线正检。19组均不具备直接写入兼容性。

片段检查要求适用分支的键存在，可空键显式给 null。新实体容器样本为非空数组，时间端点用非负整数测试，状态及来源类型暂作非空串；正式时间单位、枚举、实体必填范围和空数组规则均待批。候选 receiptSources 缺 id，而 validate.py 索引所有非 meta/outbox 行时要求 id；需批准独立边ID或复合键例外。新增机会 FK、付款引用与原字段须校验同源，不能并存矛盾事实。矩阵中的 FK 和 U 是待审建议，JSON Schema 本身不提供并发唯一性。
