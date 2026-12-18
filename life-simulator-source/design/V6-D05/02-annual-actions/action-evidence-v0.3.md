# 02-01 补证 V0.3
设计态。源码核查，不是运行验收。
UI app.js blob 507dd8aa17dfcc085755623824e6644f9e512e40：ACTIVITY、EXEC_PLAN、STORY009、START、GRADUATE、BUY/SELL/TICKET/PAY及008六专项均存在调用；调用存在不证明普通存档可达。
market.js blob 0569238e38e4859f76c568db909dc383a2506275：模拟18岁起，股票1990、彩票1987，年度购买限制，独立exchange账户，年末开奖及股价变化；全部为既有测试规则，非真实历史资格或正式价格，不修改。
证据映射：core.test.js a8769dd256901d896bc26d73964c07e26d5b7c10 明确断言四学年毕业、互斥、NPC拒绝、工资跨年与重复支付、保存回滚、资格过期；learn009.js 76a1dc80fafcad76c883b00b06ffddf9c78cc7f0 断言时间节省、作品、耐力记录、数学挑战；trade009.js 537db9a92b5a6edb58ce8879d185cf5274d54246 断言资金守恒、重复收款拒绝、失败成本、拒绝；ordinary009.py 58df2eedf046e699278d9aad361ecc301f8eb88f 有剧情阶段断言。
未运行测试，未逐项核对所有31静态ID和008可达性、市场测试、所有UI路径。02-01设计盘点主要入口已覆盖，仍PARTIAL；后续正式评审前补齐缺口。不得把测试文件存在当通过。