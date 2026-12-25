# GAMEPLAY-001 自测与复现

目标分支基线 4f1c3d8a9eec2e3ad46548a2741e070a40eb4107。工作目录 life-simulator-source/v6-v1。浏览器使用 Chromium 156.0.8078.79、Python Playwright，普通新档为合成身份数据。

```sh
python -m http.server 3025 --bind 127.0.0.1
```

另一个终端运行：

```sh
node tests/gameplay001.mjs
python -u tests/browser-gameplay001.py
node --test tests/ux.js
node tests/claims010.js
bash tests/retest-gameplay001.sh
```

回归运行器复用基线 010 的版本化断言，在临时副本只改输出目录与 localhost 端口，旧脚本及日志不覆盖。history/current/supplemental 是退出码索引，各组 run.log 存原输出。基线在改动前执行 node --test tests/ux.js。普通浏览器证据为 recap-390.png 及 recap-1440.png。59→60 和 99→100 测试从合成时钟起点执行真实 YEAR，不代表完整连跑 100 年。实际浏览器刷新与并发证据分别来自专项和既有 tabs 脚本。测试档不应与正式试玩域存档混用。
