# 人生模拟器 V5.0 首批原型

使用 Python 3 运行 `python build.py`。构建产生 `life-sim/`、`life-sim.zip` 和单文件 HTML。可用 `python -m http.server 3000 --directory life-sim` 启动目录版。游戏及存档在浏览器运行。可选 Node.js AI 代理位于 `llm/`，环境示例见 `llm/environment.example`。

游戏首页的「游戏设置」提供「V5 决策原型（新开局）」与「决策库与承诺」。试验开关默认关闭，已有存档继续使用自己的模式。

- `data/decision-v1/` 存放原始数据库、当批审核 CSV、随附说明和独立审批清单。
- `decision_data.py` 校验引用、ID 和审批，`decision-runtime.js` 执行调度、记录承诺和展示界面。
- `life.html` 含原有引擎及 V5 接口。构建从独立模块重新嵌入数据库与代码。
- `node tests/v5_decisions.js` 和 `node tests/v5_decisions.js 54` 执行可复现的内部三分支测试。
- `node tests/rectification_seed_baseline.js` 验证旧模式回归。
- `python tests/v5_browser.py --base http://127.0.0.1:3000/ --screenshots ./screenshots` 需要 Python Playwright 及系统 Chromium。
- `验收资料/` 含运行结果、映射和截图。

首批 V1 决策全部处于禁用状态。功能开关只开启测试调度。正式审批、情境、历史资格和选择映射全部满足后才可以执行。

## DEC011 学校合作

三项选择均已接入原生学习安排。完整合作与有限合作只占用当年的学习时间；专注复习会设定后续学习节奏。合作条件取自实际在读年级、同城同学和已知人设，跨年需要继续联系并重新检查双方条件。作品完成才写入共同回忆。现阶段只在测试中临时打开该草案，正式审批清单保持为空。

执行 `node tests/v5_school_project.js` 检查三项选择、读档、异地门控、跨年和重复结算。

历史候选审核属于数据维护。原始表位于 `data/`，只读管理页可从构建目录直接打开 `assets/dual-core/review.html`。游戏首页没有审核入口。

## 历史与天赋审核进度（2026-12-09）

8 条有来源的事实获准在局内展示，原始来源和日期语义见 `data/batch3/approvals.json`。另有 9 条已匹配证据待逐条复核，510 条还处于候选阶段。109 条机会规则尚无可执行审批，需要具体政策窗口、当地可用性、资格和真实行动均经核对。

已绑定的天赋从 22 项增加至 44 项，覆盖现有学习与培训。新培训标签调用原有报名与续费流程，同年同课程重复调用不再次增加进度或效果。课程沿用实际可用年份和地区。绑定数字描述的是至少存在一个可调用的行动，部分天赋的完整隐藏觉醒路径仍待打通。既有抽卡概率及数值参数已保留，候选池扩大后，同种子新开局的牌面可以不同。

`node tests/v5_reviewed_talent.js` 验证续费、跨年觉醒、年代与地区限制以及历史背景的实际显示。 `node tests/rectification_bindings.js` 输出逐项绑定结果。 `node tests/rectification_seed_baseline.js` 比较旧模式原始基线及新牌池基线。

## 深化第三批独立验收

本目录是 V5.1 深化第三批开发源码。权威入口为 `life.html`，构建生成本地试玩目录。包含历史、天赋、决策与增量数据、可选的 AI 代理、测试及验收证据。

```bash
python3 build.py
node tests/v51_deep3_vectors.js
node tests/v51_deep_vectors.js
node tests/fix_rectification.js
node tests/rectification_seed_baseline.js
python3 -m http.server 3000 --directory life-sim
```

历史候选及新增第三批候选保持停用。第三批向量为 91 项通过、29 项正向适配阻塞。完整范围和口径见 [第三批验收](acceptance/第三批验收.md)。
