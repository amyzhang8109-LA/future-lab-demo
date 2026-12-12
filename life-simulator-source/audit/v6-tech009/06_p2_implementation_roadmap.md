# 逐项审批路线

八项目前均为 **BLOCKED_BY_APPROVAL**。下列文件是未来评审定位点，正式改动应独立提交。统一回滚原则是版本化开关、保留原档和原回执；已发生的财务交易须经批准追加冲正。

|顺序、目标|已批依赖 / 待批|预计代码与结构|验收|风险与回滚|
|---|---|---|---|---|
|1 七步创建、年度时钟、人生分支|SCOPE-01、A-P01、GATE-S04；待 C01/C11/C12、PAR01/02/09|life.html 创建/settleOneYear；D04 meta、originSnapshotRef、lifeId、revision、RNG|相同初态可重建；两个分支现金/随机状态独立；三节奏无重复结算|高；停用新局入口，按规则版本继续读旧档|
|2 教育/职业共享机会发行|GATE-S01～04、EL02/JB01；待 C04/C07、PAR04/06、容量和有效期|TECH008 gate.py 为参照；D04 opportunityInstance、capacityRef、termsVersion、eligibilitySnapshot|抢同一名额最多一次；公示条款重放一致；未知资格能走其他路线|高；关闭新发行，保留已锁承诺及版本|
|3 教育独立阶段|EL01～03；待 C03～06、PAR04/05及具体区域资格|path-a-runtime.js、TECH003.engine、TECH005.school_apply；education.stages、周期与毕业回执|未报到不能在读；缺学程不能毕业；落榜/退出可继续求职；正式历史审批独立|高；旧学历只读，冻结未批准发行器|
|4 职业至真实支付|JB01、ECO01、S04；待 C06～08、PAR06/07|life.html:settleOneYear、TECH007.apply、TECH008.perform；合同、period、obligation、settlementKey|接受未上班无工资；部分支付守恒、跨年重放不改余额/RNG；旧年度与新付款仅一方入账|高；按人生版本切回原结算，对已付周期保留索引|
|5 NPC定向同意与共享时间|NP01；待 C09/C10、PAR08/09与撤回顺序|deep3-runtime.js、D04 relations/practices；scope、amount、expiry、reservation|拒绝/未知零付款；同意限用途；工作/照护不能双占；撤回不消除既成事实|高；停止新预约，保留已履约流水|
|6 D06多来源与回忆|GATE-S04、SCOPE-01；待 C11/C12、PAR10及可见性|deep3-runtime.js:deep3Echo、D04 causal/memoir；typed receiptSources、分支来源|工资可回溯工作和实付；孤立边及跨人生错误引用拒绝；回看不执行行动|中；禁用新投影、保留源收据重建|
|7 D05玩家流程|SCOPE-01、GATE-S02/S03；待 C01～12展示条款、公平校准及D05规格|life.html、TECH008 app.js；只读视图、命令意图、机会失效原因|390/1440实操同一局，成功/候补/放弃均有后续；页面切换不改变状态|中；关闭新页面路由，保留底层业务回执|
|8 D07兼容与D08验收|SCOPE-01、GATE-S04；待正式Schema、迁移方案及六个故事签收|TECH006 store.js、tests/fix_save.js、D04迁移记录；原文SHA、只读备份、恢复指针|旧档只读预览、失败恢复、配额真实失败、跨标签、跨年重放与六个完整故事|高；恢复原件与旧入口，拒绝不可逆自动迁移|
