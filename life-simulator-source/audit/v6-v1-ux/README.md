# V1.0.1_IMPLEMENTED_PENDING_USER_PLAYTEST

Issue #3，分支 v6-rearchitecture。旧试玩基线 cff4c1a15237e2f018cf842bce78323a165c7135，拉取合同后的开发起点 089a9805fa2e58772f8f711488840d5c6d112e45。

- 6ab5b80721b7a4a91a6f35042dd95cf6916eb8ad 恢复首页与导航，home.log 两个宽度。cover.jpg 与旧文件 SHA256 均为 f21b5efc83101564ed4fb0d33f2ef4e210ab62e0e1aabda37bd3b183af2702e8。
- 60d110209aed049874ffbf2ffc896cc66de012bc 家庭、候选、意图和因果，engine.log 15/15（测试脚本已更名 ux.js）。新增字段按需扩展，旧 V1 余额不重置。
- 64ca340d75c8342d5c7dc1b1cbfe72ce6870c04e 完成交互与测试。最终证据以下表为准，重复运行不累加。

|验收|结果|证据（图片文件后缀 -390.png 与 -1440.png）|
|---|---|---|
|101|PASS|legacy 原版、before 修复前、home 恢复后，home-final.log、compat.log 及 routes-final.log|
|102|PASS|baby、guardian；父亲接夜班雇主 -6 家庭 +6，另一分支陪伴不转账。四年不同安排见 ux.log、interaction-final.log|
|103|PASS|四岁半日托育、五岁入园用品等，家长代理，不产生入学身份|
|104|PASS|按年龄、在读、工作、资源与当年已办事项筛选，见 domain/activity.js、ux.log、routes-final.log|
|105|PASS|preview、result；家务、绘画、日用品、工作资格、计划重开。仅本地有限意图，不支持通用语义理解|
|106|PARTIAL|interaction-final.log 两种宽度均实际测试 Chromium 禁用麦克风降级；启动、停止、中文回填使用模拟回调，未验证真人语音识别。interaction.log 首次 CDP 权限描述符错误已保留|
|107|PASS|phase、annual，按实际前后快照显示，无结算阶段明确说明。快速跨年保留回顾，未报到或接受有过期确认|
|108|PASS（桌面 Chromium 双视口）|interaction-final.log，390×900 和 1440×900 固定底边、五区切换、末按钮位置、无横向溢出。未测实体手机输入法|
|109|PASS|compat.log 旧提交代码临时生成 C 档，升级后原槽校验一致，50→56。ux.log 重试不重复转账。非旧 life.html 迁移|
|110|PASS|v1.log 12/12 含 PAY-QA/B、历史禁用；旧存档 70、固定种子 159、界面 107、D04 19 全过。routes-final.log 双视口完成原路线|
|111|PASS|future、ux.log；1960—1965 的来源回执于 1966 复核。两局家庭余额 50/60，成长不同。年份和金额均为游戏模拟|

## 复现
在 life-simulator-source/v6-v1 启动 python -m http.server 3000，另一终端在同目录执行以下命令。Chromium 156，Python Playwright，Node 24。截图脚本会写入本目录，请在副本运行。legacy 只读参考使用临时 localhost:3041 服务上一级目录，before 为修改前留证。

~~~sh
node --test tests/core.test.js
node --test tests/ux.js
python tests/home101.py
python tests/compat.py
python -u tests/experience.py
python -u tests/browser.py
cd ..
node tests/fix_save.js
node tests/fix_seed.js
node tests/fix_v3_ui.js
cd design/V6-D04
python -B -m unittest -v test_contracts
~~~

ux.js 包含原 12 项与 3 组新增断言，共 15 项。旧基线独计。BR-07 未复测，手机真机、真人语音与软键盘仍待验证。旧 life.html、旧档、D04、主分支未改。1977 仅历史背景。回退时保留原存储，避免用旧构建在同一域名继续写入新版进度。
