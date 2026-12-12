# 1986 机械厂面试 · TECH008

P1 产品实验。Python 3 标准库运行后，在同一台电脑打开 http://127.0.0.1:8008/ 。数据库路径可自行选择。每个浏览器会话使用独立随机 cookie，刷新可继续；计时依据服务器时间。当前提供本地运行入口。

```sh
cd life-simulator-source/prototypes/tech008
python server.py --db /tmp/interview-qa.sqlite --port 8008
```

选择普通技术岗位，按“开始挑战”。点击或用 Tab、Enter 依次选择两枚相邻零件。有效三连后消除、下落、补充；无可走交换会重新生成可玩布局。最多十次有效交换、两次提示，限时或免计时可选。提交后可接受岗位。打开“本年行动与账本”进行报到、工作、核算和领薪。文字调查使用本地固定词条。平静年份可以直接推进。

|小游戏|原始分|标准分（封顶100）|
|---|---|---|
|三消|实际消除零件总数，含连锁|原始分×2|
|数字逻辑（含晋升契约演示）|五题答对数|原始分×20|
|翻牌|最多24次翻牌，配对成功数|原始分×25|

基础、普通、竞争三档的通过/候补下限分别为65/45、80/60、90/75；限时120、90、75秒。同一年度同一场景共用报名次数，包括免计时模式。下一年可再挑战，原1986招工的空缺不会自动延期。数字逻辑通过产生学校机会；报到、在读和毕业不在本轮切片内。翻牌须完成四对才产生训练证据。晋升原型只产生机会。未接线上模型。

## 验证

以下命令在本目录运行。浏览器脚本需要 Python Playwright 与 /usr/bin/chromium，服务器须先启动。截图由脚本逐次写入，两次独立会话使用相同初始种子54。board截图为第一次交换后，result截图为真实提交后。tests.log 包含工资来源回执与实际操作输入。

```sh
PYTHONDONTWRITEBYTECODE=1 python -m unittest -v test_gate >tests.log 2>&1
PYTHONDONTWRITEBYTECODE=1 python -u browser_test.py http://127.0.0.1:8008 >browser.log 2>&1
(cd ../../audit/v6-tech007 && PYTHONDONTWRITEBYTECODE=1 python -m unittest -v test_lab) >tech007.log 2>&1
(cd ../../design/V6-D04 && PYTHONDONTWRITEBYTECODE=1 python -m unittest -v test_contracts) >d04.log 2>&1
```

gate.py 实现玩法和资格判定；server.py 是隔离 HTTP 与 SQLite 事务入口；index.html、style.css、app.js 提供手机及桌面共用界面。共用试验门槛只为比较流程；游戏间原始分与真实难度不可直接横比。
