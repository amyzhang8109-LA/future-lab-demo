# Codex单次任务入口：V6-PLAN-003-004（D03规则收口＋D04数据库设计）
基线：TECH005 8212d6c364dabc20af501ce71dcfec4419035129；branch v6-rearchitecture，严禁修改main。

请顺序执行：
1. 读取 `life-simulator-source/audit/v6-tech005/README.md`、`32条裁定.csv`、`7项后天特质.csv`、`585项规则测试台账.csv`、TECH003原型及V6-D02十份评估。
2. 读取 `life-simulator-source/design/V6-D03/V6-D03_规则总控及TECH005产品裁定.md`，核对拟定的27移除候选＋5子类型、T014/T080行为来源与旧档保护。对尚未审批的条款在review台账中标`PROPOSED`，不能直接改旧绑定。
3. 基于D03总控完成`design/V6-D03/review/`的设计追溯索引、已批准/待确认边界、D03-C职业创业经济规则接口模板及待补历史资料。不得假装全部D03已完成。
4. 再读取 `design/V6-D04/V6-D04_数据架构及迁移设计任务.md`，按其目录完成D04-A的字段/实体/行动证据/账户/历史规则schema设计、JSON Schema草案、可运行schema验证脚本、合法/不合法fixture、迁移与故障矩阵。此任务以文档与隔离验证为主，**不做生产数据库切换、不要求实现IndexedDB**。
5. 复用TECH003六项独立测试＋TECH005 107项隔离测试作为已存在证据，区分`existing evidence`与本次新增运行结果，不把478阻塞自动计为通过。
6. 交付包含：文件目录及Git SHA；D03产品待审批列表；D04 schema结构校验与故障用例日志；与旧引擎不兼容之处；进入D04-B浏览器存储原型的准入条件。

硬禁令：不得修改main、旧档、历史正式机会、旧运行绑定、人才抽卡概率/倍率/积分；不得将测试夹具的1977资格、工资、学费视为史实；不得宣布规则全闭环。
