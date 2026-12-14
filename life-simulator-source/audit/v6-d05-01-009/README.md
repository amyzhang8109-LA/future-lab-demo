# 009 复现

[结论及证据索引](../../project-management/codex-feedback/TASK-20261214-009-REPORT.md)。从 life-simulator-source/v6-v1 运行，Node 24、Python 3、Playwright、/usr/bin/chromium。另开终端运行 python -m http.server 3000 --bind 127.0.0.1。复现会更新审计目录，建议在独立 checkout 操作。旧版回归原日志保留测试器行末空格。

```bash
d=../audit/v6-d05-01-009
python tests/audit009.py
node tests/A009.js >"$d/A.log"
node tests/learn009.js >"$d/B1.log"
node tests/people009.js >"$d/B2.log"
node tests/trade009.js >"$d/B3.log"
node tests/D009.js >"$d/D.log"
node --test tests/core.test.js tests/ux.js >"$d/core.log"
python -u tests/browser009.py >"$d/C-final.log"
for n in ordinary tabs; do python -u tests/${n}009.py >"$d/${n}.log"; done
python -u tests/select009.py >"$d/select009.log"
python -u tests/legacy009.py >"$d/upgrade.log"
GAME_URL=http://localhost:3000/ python -u tests/storage.py >"$d/storage.log"
bash tests/retest009.sh
cat "$d/regression/results.txt"
python tests/status009.py
```
其中 select 的实际归档文件为 select009.log。历史首次失败记录不由上述命令覆盖。
