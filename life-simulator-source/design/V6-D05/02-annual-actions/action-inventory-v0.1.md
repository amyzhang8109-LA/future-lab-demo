# D05-02-01 行动盘点与基础结构 V0.1
状态：正式设计进行中；EXECUTION_DISABLED；不是开发指令。010有限基线，来源 activity.js、config/childhood.json、config/growth.json、domain/links.js、domain/story/business.js（本轮读取）。以下为源码盘点，不代表独立运行通过。
## 已核对静态行动
|原ID|行动|现有基准点|现有条件/效果|
|---|---|---|---|
|home-0-0 至 home-5-1|六年龄各两种家庭安排，共12项|玩家0|每年一项，照护者可用、家庭预留/雇主余额；六岁复核原回执|
|chores|家务|2|亲情|
|father|陪父亲散步|1|亲情|
|draw|绘画|2|art|
|run|跑步|2|health|
|shop|日用品|1|个人支付2游戏单位、亲情|
|play|邻里跳绳|2|6–11岁，community|
|community|社区劳动|2|12岁起，community|
|craft|练手艺|3|已有工作，skill|
|research|读书研讨|3|无工作且在读，skill|
|homework|课后练习|3|无工作/在读且小于15岁，skill|
|prepare|求职技巧|3|其余15岁起，skill|
|siblings|陪兄弟姐妹|1|存在兄弟姐妹，亲情|
|talent-math / talent-reading / talent-language / talent-sports / talent-music / talent-writing / talent-memory|七种训练|各2|6岁起、年份>=1950，独立training字段|
合计31个静态ID（12+12+7），非同年同时可用；基准点不是小时，实际由quote计算。growth配置中五个已有动作不得重复注册。家务等普通行动当前没有统一的NPC同意/可用检查，列规则评审缺口，不直接改规则。
## 动态入口与归属
PLAN/EDIT_PLAN/CANCEL_PLAN/执行计划：意向与实际行为分离，复用原回执。WORK：现有工作入口，先有岗位，工资应付与到账分离。T031/L003：survey/help/invest/deliver/collect及L003 partner/validate，按story、阶段、订单、年份区分，不将重复key当作全局ID；已验收待收跨年保留，collect零点不产生重复收益。原订单标签待修。其他天赋剧情、教育/工作路由、UI调用及完整测试映射尚待逐项盘点，不计入31。
## 建议逻辑表（待02-05批准）
ACTION_DEF：稳定ID、原ID、名称、分类、归属、版本、处理器、启用状态。
ACTION_GUARD：年龄、时代、地区、实际身份/资格、资源、NPC、互斥、频次、证据来源。
ACTION_COST：基准时间、quote引用、实际时间、账户、金额、预留、失败成本；不新增币种。
ACTION_OUTCOME：分支、即时效果、实际投入、回执类型；受阻不执行。
ACTION_CAUSE：来源回执、条件、到期、目标引用、取消/替代、待绑定状态。
ACTION_EVIDENCE：原处理器、测试ID、证据类型、SHA、验证状态。
计划和执行实例继续使用现有状态中心及统一事务，不另建账本或平行引擎。设计表不等于物理存储表。
## 待补齐
全量路由/动态剧情/测试映射、年龄矩阵、成本与分支评审、四样板因果图；未批准的NPC同意、成年行动、时代资格及新数值不执行。保留旧ID及存档，迁移方案另审。