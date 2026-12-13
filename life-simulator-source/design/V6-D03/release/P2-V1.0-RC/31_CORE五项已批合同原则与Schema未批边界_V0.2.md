# V6-D03 P2｜CORE-01—05正式合同原则裁定 V0.2

**2026-12-13用户明确逐项批准五项合同原则：`APPROVED_PRODUCT_TECHNICAL_CONTRACT_PRINCIPLE`（5/5）。**

## 用户批准范围
- **CORE-01 唯一人生状态与分支**：同一人生唯一lifeId与人物家庭账户事实；统一revision/clockCursor/rngState权威提交；分支独立可变状态。**未批**：birthPrecision及originSnapshotRef等具体字段;旧档迁移格式。
- **CORE-02 统一时间与原子事务**：统一时间写入；受信事务原子提交与失败回滚；跨年业务实例幂等，已完成行动不因改计划消失。**未批**：时间点数;预约取消规则;commandDigest/settlementKey具体设计。
- **CORE-03 工资唯一现金写入权**：职业域产生实际工作及应付工资；economy域唯一记实付现金；新旧发薪按版本隔离避免重复记账。**未批**：工资金额周期;payrollMode枚举及切换迁移;冲正权限。
- **CORE-04 学校与岗位机会预锁定**：机会发行方赛前明确资格/容量/条款与承诺；挑战只出可信成绩；教育职业后续履约独立。**未批**：学校与岗位资格/容量数值;候补排名算法;opportunityInstances字段。
- **CORE-05 旧档保护恢复与真实因果**：原存档留痕只读保护；未提交故障回滚与已提交追加冲正有别；D06因果回忆依真实回执及跨人生隔离。**未批**：receiptSources字段;实际BR-07验证;恢复与迁移授权。

该裁定只批准五项**最小技术产品合同原则**，不是Schema字段/枚举/唯一键、处理器、合同实现或TECH-010/011开发批准。

## 严格保留的未批准边界
- D04/D06的具体候选字段、版本策略、数据类型、Schema diff、运行写权限配置、迁移与冲正格式均`SCHEMA_PROPOSAL_ONLY`；不得改`design/V6-D04/snapshot.schema.json`、`validate.py`、数据库或生产引擎。
- P2-C01—C12十二项详细合同依旧12/12`PROPOSED`，P2-PAR01—PAR10十组参数10/10`PROPOSED`；A/B/C合成数值仍`BALANCING_DRAFT`。实际报名年龄、地域资格、学校与岗位名额/分数、学制、工资与NPC概率、时间成本均不在批准范围。
- 此前已批的`SCOPE-01`首发范围、`GATE-S01—S04`结构、六项`P0`业务边界保持原有层级；不得把此前批准升级为详细合同。
- `OP_CN_1977_01=DISABLED`；`meta.mode=FICTIONAL-QA-ONLY`及`history.enabled=false`的现有D04-A隔离约束不变。
- `CORE-Q01—Q14=NOT_RUN`，TECH009的4条隔离PASS和40项正式P2 BLOCKED不因批准合同原则而变成集成测试通过。TECH006`BR-07`仍未验证。
- 原GDD、七步创建、年度八步、75 ACT、120天赋、30挑战、8人生评分、老存档、抽取概率和旧运行绑定不可擅改；`main`保护不变。
- **不新增Codex任务，不启动TECH-010/011开发，不修改运行代码、正式Schema或数据库。**

## 审批记录位置
- 权威逐ID表：`30_CORE-01至05正式合同原则审批台账_V0.2.csv`。
- 本文是`26_CORE-01至CORE-05五项最小技术产品合同评审_V0.1.md`的**最新批准附录**；旧稿`PROPOSED`描述属于起草历史，不代表当下合同原则未获批准。
- `27_CORE-D04-D06最小Schema差异逐项审批矩阵_V0.1.csv`中的候选字段仍为**待批Schema**。下一步先审批最小Schema契约与技术接口、旧工资切换版本兼容，另行授权TECH-010/011及正式集成测试。
