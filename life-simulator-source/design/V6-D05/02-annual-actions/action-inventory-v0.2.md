# D05-02-01 补充盘点 V0.2
2026-12-18，设计态，EXECUTION_DISABLED。继承 action-inventory-v0.1.md 的31个静态ID，不将命令或剧情key相加为行动总数。
## 动态入口源码映射
|入口/原命令|处理器|条件与效果|相关既有测试文件（待逐断言核对）|
|---|---|---|---|
|PLAN/EDIT_PLAN/CANCEL_PLAN/EXEC_PLAN/ACTIVITY|activity.js|计划不执行；实际行动复核年度、时间、资金|005.js/browser005.py|
|START/ANSWER/QUIT|opportunity.js/engine/life.js|1977起且17岁起、无在读/岗位、年度互斥；虚构三机构考核|005.js/browser006.py/legacy006.py|
|PRACTICE/ACCEPT/DECLINE/REPORT/STUDY/GRADUATE|path.js|准备、录取选择、报到、逐年学习、毕业分别结算|core.test.js/004.js|
|ASK/SUPPORT/CARE|path.js|学习资助须当年许可，家庭转个人；照护10岁起|core.test.js/004.js|
|WORK/PAY|economy.js|工作产生应付，分笔到账，防重复|core.test.js|
|BUY/SELL/TICKET|market.js|已有模拟市场入口；具体资格及结算待细审，不扩展|002.test.js/003.test.js（待核对）|
|PARTNER008/MENTOR008/LESSON008/REVIEW008/DRILL008/PROJECT008|mentor/lesson/recovery/practice/project.js|旧专项入口，是否普通游戏可达待核对，禁止重复注册|mentor008.js/lesson008.js/drill008.js/project008.js|
|STORY009|story/core.js|按天赋、年龄、剧情阶段及token执行|learn009.js/people009.js/trade009.js/ordinary009.py/legend010.py|
|WISH/YEAR/NEXT/FORK/CREATE/UPGRADE009|engine/life.js|状态/时间/存档控制，不计年度业务行动|core.test.js/legacy009.py/tabs009.py/quota010.py|
## STORY009 样板子路径（key需以story+阶段区分）
T001 count→extra→contest；T011 balance→practice→ride、qualify→review→retry、17–22考核失败复盘；T051 toy→wheel、learn→make→test/repair→reduce；T061 listen→beat→show；T071 run→drill→rest→record→race；T091 news→survey→apply；T024/L009 meet→invite→lesson→share或return→refer→propose→publish；T041 group→assign；T085 ask→teach→feedback；T031/L003 survey→help或invest→deliver→collect，L003另有partner/validate及成年订单。decline为放弃机会。均为现有模拟机制，非新增正式剧情。
## 缺口
已读取主要处理器和引擎命令列表；未完成所有UI调用、旧008可达性、market具体规则、逐测试断言与最终SHA实测映射。测试文件名仅是定位线索，不是通过证据。原31静态ID保持；不得把未核实入口作为可执行数据。02-01仍PARTIAL，先准备02-02草案，正式完成02-01后再评审矩阵。