# D · 因果及恢复

validate.py 要求 receipts.parentId 指向更早的 expectedRevision；causal.sourceReceiptId、memoir.sourceReceiptId 仅检查引用存在。单一父节点和时间顺序不能证明全部业务来源。D06建议消费已提交 outbox，以 (lifeId,源ID,效果ID,关系类型) 去重，核验规则版本、主体和可信处理器。按严格递增提交序拒环，同事务多边须补子序号。缺源、孤立、自环、跨人生和未提交边拒绝。分支只读追溯祖先快照，禁止把祖先回执当本局付款依据。回忆按授权投影，默认不可分享；重建不得推进RNG或新增事实。

migration.originalSHA256 受格式约束，validator 未读取原件验证哈希。TECH006 store.js 的 preview/backup 可复用。建议原始字节独立只读备份、校验哈希、生成隔离副本、验证再切恢复指针；中断保留旧指针。旧学历和旧资金缺来源时只读保留，不补造回执。未提交失败回滚，已提交纠错需独立权限、reversalOf 引用、等额反向分录和防重。原 journal.kind 缺冲正语义；部分冲正额度和授权角色待批。

BR-07 仍 NOT_VERIFIED。prototypes/tech006/evidence/verified.txt 三次记录限制源配额后仍写入24MiB。必须用真实浏览器观察实际 QuotaExceededError / abort，重开校验快照、备份、指针、RNG、回执，释放空间后重试一次。SQLite 回滚不能证明浏览器磁盘配额、跨标签升级、强退断电、同源清理、移动Safari或独立备份恢复。
