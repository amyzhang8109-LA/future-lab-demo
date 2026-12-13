# V6 独立试玩验收记录

基线 851ff456fe3f1cee35b10698287784c1eb79417b，分支 v6-rearchitecture。评估 M3，可在本地玩通三条路线。M4 待复验。未获用户试玩终验。没有发布生产版本。

## 复现与计数
在 life-simulator-source/v6-v1 执行以下命令。Node 24 各阶段 dev01 至 dev06 日志为累计快照，不能相加。DEV06 的 12 项含 1 项席位单元测试、11 项内存事务与领域组合测试（含夹具）。独立 Chromium 两种宽度各一次 UI 集成。旧系统集成 0 项。

```sh
node --test tests/*.test.js
python -m http.server 3010
# 第二终端
python -u tests/browser.py
python -u tests/storage.py
cd ..
node tests/fix_save.js
node tests/fix_seed.js
node tests/fix_v3_ui.js
cd design/V6-D04
python -B -m unittest -v test_contracts
```

旧基线分别 70、159、107、19 全通过，见同名日志及 d04.log。initial-failure.log 保留首轮抽取依赖问题。ui-first.log 是后台页等待过长人工中断的一轮，调整前台焦点后 ui.log、ui-final.log 均跑完。storage-large.log 是中间脚本语法错误，修正后以 storage-seat.log 为准。开发工具强制配额尝试均未稳定触发异常。

## D08 故事与断言
- Q01/02/17、S01。core.test.js 七步起点、重放与冲突、保存失败、固定种子两局对照。浏览器七步真实填写，1966 年读书后关页重开，能力为 1。child 截图。
- Q03–06、S04。直接应聘报到后只替换测试工资为 100，工作后形成义务。1977 付 40，跨年重试全状态不变，1978 再付 40，欠 20。伪分期、自传金额、旧通道被拒绝。dev06.log 记录流水。正常 B 档 20 分 8/8/4，paid 截图现金 18。
- Q07。lock 同席拒绝第二人，storage-seat.log 临时单席记录的并发 CAS 两名申请者一成一拒。仅测共享锁和存储原语，不代表联网多人匹配。退出、过期释放有单测。
- Q08–10、S02/03。报名锁定版本、竞争对手、同分顺序与席位，答对八题得 80，第五名竞争两席进入候补。真实 UI 分支一四学年后 1981 毕业，另一分支培训入厂。单局从出生、读书、毕业到工作领薪推进至 1982，见 dev06.log。机会、报到与履约分开。
- Q11/12、S05。申请被拒不付款，培训加工作后照护被拒，次年可陪诊。另测过期、超额、错用途、家庭与个人总额守恒。
- Q13、S06。分叉后原局读回，独立 RNG、账户、回执及条件机会。回忆由实际来源生成。fork 截图及两局完整快照断言。
- Q14/15/18。见变更清单、旧回归。只允许三条虚构 track，历史 ID 拒绝，1977 年广播只读。
- Q16 部分通过。Chromium 156.0.8078.79，390×900 与 1440×900，真实 IndexedDB、跨标签旧版本拒绝、坏槽回退后续写、已提交后 chrome://crash 触发 crash 事件，重新打开恢复 revision 4。storage-seat.log 配额显示 1 字节，实际提交仍成功，BR-07 NOT_VERIFIED。未测物理手机、断电与写入中崩溃。

## 版本索引
- 3fad12a44c6b99539b41d598ebfa34b600d4e325 DEV-01 Create independent seven-step life coordinator and IndexedDB store
- e0bc87a671f52e5ccd25dacb6587a833fd770b0b DEV-02 Settle verified installments with separate payroll obligations
- 9366f10b13a161636a729dc150552a6414443d15 DEV-03 Freeze simulation terms and score interactive ranked and guaranteed challenges
- 2d5b1a1f03d7215c00ec4f86dd354ca15daa12ff DEV-04 Connect study periods, work, family authorization, yearly time and life branches
- 9042868c79ec2e26ab77a00479fd5d63459f08c5 DEV-05 Play both school and work branches through responsive browser UI
- af2a309c7e5d90e7f8315956e26dbd15a05e9fa4 DEV-06 验收、回滚与恢复，见 dev06.log、ui-final.log、storage-seat.log。
