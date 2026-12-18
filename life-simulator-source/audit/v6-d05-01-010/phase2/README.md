# TASK-20261215-010 第二阶段复现记录

源代码 7bc27cce9e58a8d352d2b943095c91b0a39ee98e，工作目录 life-simulator-source/v6-v1。使用独立 checkout 和临时 Chromium 用户配置，测试会重新生成同名日志。Node 24、Python Playwright、/usr/bin/chromium。另开终端运行 python -m http.server 3000 --bind 127.0.0.1。

```bash
p=../audit/v6-d05-01-010/phase2
node tests/repro010.js >$p/after.log
node tests/claims010.js >$p/claims.log
node --test tests/ux.js >$p/core.log
python tests/reg010.py >$p/history.log
bash tests/current010.sh
python -u tests/quota010.py >$p/quota-final.log
python -u tests/browser010.py >$p/local-final.log
OLD009=1 python -u tests/browser010.py >$p/from009.log
python -u tests/tabs009.py >$p/tabs-final.log
python -u tests/legend010.py >$p/legend.log
python $p/verify.py >$p/hash.log
python -u $p/smoke.py >$p/smoke.log
GAME_URL=https://amyzhang8109-la.github.io/future-lab-demo/life-simulator-v6/ python -u tests/browser010.py >$p/pages.log
```

before.log 为修复前使用同一 repro010.js 和指定出生年测试辅助函数的输出。旧版浏览器复现用 git show dde8f4b 返回实际 009 文件，跨年后切回当前代码读取同一浏览器记录。legacy/prior 为旧页面，legacy/due、paid 为恢复结果。from009.log 首测中手动中止被提示为版本冲突，已在最终 storage/db.js 区分，见 local-final.log。public 为线上实测。公网脚本只在测试上下文忽略云端代理证书问题，另以 verify.py 用系统证书校验公网文件字节。不是手机真机测试。

## 计数

history.log 和 current.log 每行末尾是子进程退出码，须全部为 0。historical 和 current 下各脚本的 run.log 保留原输出。reg010.py 仅在临时拷贝定向替换已批准的断言和审计输出路径，未修改原脚本。retest009.sh 的历史套件由 reg010.py 等效调度一次；helpers009.js 是被导入的工具。status009.py 从本批日志重建表，保留 008/009 历史列名。不要将矩阵、选择器、脚本组、试验夹具与业务验收数相加。

- 005 第 110 行与 browser005 由普通绘画 1、演示 2 改验普通 1.1、演示 2.1，额外 0.1。依据 B、D。实验额外 1 仅在旧夹具中。
- 007 第 67 行按 D 验 T001 3→2.1、T002 和 T006 2→1.4。第 132 行按 B 验普通 5、优质 1。browser007 固定种子 15 逐卡校验 ID 与等级及绘画 1.1。原非零输出仍在 ../../v6-d05-01-009/regression。
- A 年龄、C 副本、E 窗口、F 隐藏、G 正式与隔离、H 范围分别见 current 中 A009、legacy009、D009、ordinary009、tabs009 和 status.log。无其他业务断言改写。

## 异常记录

首次临时目录缺少 helpers009 导致 4 个脚本无法启动，见 runner-first*，补上链接后重新运行全部。browser-harness-failed.log 为脚本局部变量覆盖模式开关，修正后重跑。BR07.log 首次在已打开的连接上降配额未可靠触发，已保留。quota-reopen 和 quota-final 在创建前设置受控配额，创建后收紧到 65536 字节并重开库，在年度事务内增加 16 MiB 随机测试写入，真实浏览器返回 QuotaExceededError。检查原存档摘要未变、额外键不存在、解除限制重试成功。local-final.log 的提示检查使用注入异常和真实事务 abort，独立于受控拒写，不代表物理磁盘耗尽。
