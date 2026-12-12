# V6-TECH-009 · P2技术准备与隔离验证

分支 v6-rearchitecture。任务一、二审计基线 5b359687ad5f04654c59127601620decb3abd1d7，任务三至五起始 SHA f57047ce96eff61b6ca207fce31a30493e055eff。只读复用已有隔离处理器；新增文件限于本目录。见提交页的 Changes，或运行 git diff-tree --no-commit-id --name-status -r <提交号> 获取完整清单。

|工作|交付|
|---|---|
|既有能力与缺口|01_existing_code_audit.md、02_p2_gap_matrix.csv；既有原始回归输出在 logs/|
|Schema提案|03_d04_d06_schema_diff_proposal.md；原中文文件保留供原链接访问|
|测试设计与证据|04_p2_test_matrix.csv、verify009.py、logs/verify009.txt|
|三档模拟|05_balancing_simulation_report.md、simulate009.py、logs/simulation.txt、logs/balance_records.json|
|分步审批|06_p2_implementation_roadmap.md、07_risks_and_approval_requests.md|

## 计数口径

44个用例设计＝12项C合同＋14项GATE场景＋14项P0边界＋4项关键回归。每个ID记录输入、动作、断言及缺口。4项回归已写成可执行测试并实际运行4项，通过4、失败0。40项正式用例均已写设计、正式执行适配未实现40、阻塞40；两个40指同一批行。局部回归只计自身一次：教育挑战后跨年没有学历或现金变化；计划未完成不能触发T080；工资支付跨年重放返回原回执且完整快照不变；同年第二次工作遭拒、下一年度可完成。正式P2集成运行0、通过0。

另有10个合成模型场景 × 3档 = 30次模拟，逐项反证断言并再运行一遍比较确定性。与以上44个设计分账。任务一、二的旧回归、TECH005的107项和D04原有19项均不计入本轮新增P2通过数。

## 复现

从本目录执行，无附加依赖。verify009 复用 TECH008 的 unittest 夹具与 TECH005 已完成行动门控；数据库均由临时目录创建并清理。simulate009 只读 RC/24，与游戏模块无导入关系。

```sh
PYTHONDONTWRITEBYTECODE=1 python verify009.py >logs/verify009.txt
python simulate009.py >logs/simulation.txt
```

先审批可信人物/时钟、共享机会、教育与工资履约，再审批NPC时间、因果、页面、存档与端到端验收。当前无正式P2发布许可。
