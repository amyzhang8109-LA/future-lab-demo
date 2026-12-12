# V6-TECH-006-Q｜BR-07真实存储配额故障专项复验
状态：PROPOSED；不代表D04-B已结案。基线：a90f6c889bd0ccaf81f0c217831b511cb8904532。
分支：v6-rearchitecture。严禁修改main及旧存档，禁止启用历史机会和正式迁移。

## 已验证基线
真实Chromium 156.0.8078.79、三个独立配置，BR-01～06与BR-08～10三轮通过。BR-07采用`Storage.overrideQuotaForOrigin(quotaSize=1024)`后连续两次24MiB写入仍成功，真实QuotaExceededError未观察，故NOT_VERIFIED。原始证据在evidence/run-{1,2,3}.json和verify.py、store.js。不要把模拟abort算作BR-07。

## 专项目标与执行顺序
1. 复现并确定配额覆盖的语义：记录`Storage.getUsageAndQuota`返回的quota、usage、usageBreakdown、覆盖前后数据，明确存储桶/Origin、持久化模式、浏览器版本、DevTools协议是否真正对IndexedDB生效。排查persistent context及独立浏览器 profile 对配额的影响，不要把读取到低配额当作写入被限制。
2. 在**隔离新profile及新origin**执行多个独立故障途径：可控实际磁盘空间不足的测试容器/受限卷、浏览器特定存储限制或配置、真实超额写入。仅当浏览器实际抛出可确认的QuotaExceededError/AbortError或明确配额拒绝证据，才标BR-07 PASS；其他途径应分别标真实IO限制、模拟故障或者NOT_VERIFIED，不得混淆。
3. 在真实拒绝发生前记录snapshot、revision、rng、postings、receipts、evidence、commands、instances、backups、pointer及原始旧档备份SHA；拒绝后关闭全部标签页、重新打开并逐字段/哈希核对，确保没有半笔交易、原存档可读取、旧备份仍能独立导出。
4. 分别验证“大额普通事务”和“大额旧档备份”路径；已成功写入的24MiB数据不应出现在一个宣称回滚的样例中。重试同一commandId、同一业务instance但不同命令、正常释放空间后的下一次成功保存。
5. 若无法使浏览器真实拒绝，明确诊断并维持BR-07 NOT_VERIFIED，不再无限尝试相同的CDP设置。提出目标浏览器/环境以及独立恢复措施；不伪造结果。
6. 核对现有原型使用ACT058且将测试学费与健康证据放在同一事务的业务语义：保持隔离，不将此fixture作为正式职业/成长动作处理器。

## 交付
提交至`life-simulator-source/prototypes/tech006/quota-followup/`，包括README、可重复运行的最小脚本/环境、浏览器及CDP版本、错误原文、写前/写后/重启哈希及账本、PASS/NOT_VERIFIED结论、TECH006其余9项回归结果。修改原型须单独说明范围，且不得将真实磁盘满误报为浏览器origin quota。
正式数据迁移、生产IndexedDB选型或上线需要单独验收，不随本次通过自动启动。
