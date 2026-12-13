# TECH-010-PREP · 只读预审

基线 v6-rearchitecture / d6983a2be03616af15bba3a11f2b769f8e420cda。以 RC/30、31 更新 CORE 原则状态，RC/32、33 仅作提案。原 009 的 4 项隔离通过、40 项正式阻塞均单列。新目录内 01–07 分别为现状、字段矩阵、工资、事务、因果、验证矩阵和审批请求。

在本目录用已安装 jsonschema 的 Python 3.10+ 运行下列命令。标准输出含环境、输入摘要、逐项拒绝原因和失败堆栈。耗时可变。脚本重建两个 CSV 和日志，库文件限内存或本目录临时文件，结束清理。所有测试使用 FICTIONAL_QA_ONLY，基线快照保持原有连字符枚举。

```sh
python -B preflight.py >logs/run.txt 2>&1
```

实际退出码 1。27 项隔离检查中 26 PASS、1 FAIL。19 项通过指候选片段符合局部约束且旧版按预期拒绝。另7项通过涵盖基线、版本、因果边、最后一席、时间交叉、分期唯一索引、约束失败回滚。TECH008 换命令重发付款失败，详见03。14项正式 CORE-Q 均 BLOCKED / NOT_RUN，正式通过0。日志中的 test_field_NN 对应02的 field_NN；06的 # 后为搜索词。基线校验器只读导入，片段试验没有组装正式新快照。无正式集成、浏览器复测或历史放行。

SCHEMA PREFLIGHT ONLY，NO FORMAL SCHEMA OR TECH-010 IMPLEMENTATION
