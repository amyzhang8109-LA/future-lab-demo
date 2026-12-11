# V5.2 第一阶段与 PATH-A 验收

## 第一阶段

- `tests/fix_dual_batch3.js` 对 17 个证据 ID 验证状态迁移，保持 0 个可执行机会以及未审核内容不上线的断言。和旧的 9≠17 输出可一并核对。
- `tests/fix_score2.js` 验证无愿望可以真实开局，缺必填地区仍禁止，有愿望仍能正常开局；评分、回忆录归档与旧档断言保留。总计 82 项通过。
- `action-inventory.csv` 覆盖全部 75 个行动，列出当前已接入的实施、条件、成本、结算及测试字段。未接到真实结算的行动保持空映射，家用转账不冒充联合筹资。

## PATH-A 工作范围

`path-a-runtime.js` 和 `life.html` 中的 `s_gaokao`、`mgResolveGaokao`、`s_university`、`s_career_pickRole`、`mgResolveJob`。

在游戏设置开启「V5.2 学历闭环」，创建新人生。普通高考→录取→接受或暂缓/放弃→原生补年修读→毕业→投递→原生面试入职。录取与修读不授予学历，暂停不推进游戏时间。原生考试、大学分支、生活费用、职业和薪酬结算保持，选项只记录实际证据。退回重载不会重复考试；后续仍可通过原生求职。旧档及关闭模式继续走原路径。毕业前生活费用沿用原引擎，未制定新学费或奖助学金数值。

适用范围为普通本科及专科录取与原生单位求职。特长招生、恢复高考专项、留学和研究生的旧分支保留原结算。未建立未录取、在读退出及二次报考的完整链。其他五条人生路径、地区历史审批、新天赋与 NPC 适配、全账户勾稽不在本次阶段结论内。真实能力→成绩→录取仍沿原规则；未引入未经确认的录取或面试失败阈值。

## 平行测试

同一 1990 年出生、1980 年代之后的现代招生环境、18 岁起点、种子 54、相同的确定性考试和面试成绩。用原生回调和年度界面驱动，分别选择接受与放弃录取。详表在 `education-parallel.json`。

| 年份 | 接受录取 | 放弃录取 |
|---|---|---|
| 2009（+1） | 高中学历，修读中，收入 0 | 高中学历，工程师，年薪 37,822 |
| 2011（+3） | 高中学历，修读中，债务 8,496 | 高中学历，技术员，债务 0 |
| 2013（+5） | 本科，高级工程师，年薪 95,271 | 高中，技术员，年薪 46,112 |
| 2018（+10） | 本科，技术经理，年薪 252,391 | 高中，技术员，年薪 81,595 |

结果来自同一个种子与两条实际分支，其他随机调用随路径自然变化。财富及债务数值不是收益承诺。

## 复现

在源码目录运行：

```bash
python build.py
node tests/fix_dual_batch3.js
node tests/fix_score2.js
python tests/v52_action_inventory.py
node tests/v52_path_a.js
node tests/rectification_seed_baseline.js
node tests/v51_deep_vectors.js
node tests/v51_deep3_vectors.js
python -m http.server 3000 --directory life-sim
# 另一终端，需 Python Playwright 与 /usr/bin/chromium
python tests/v52_path_a_browser.py http://127.0.0.1:3000/ acceptance/v52
```

43 项 Node 执行范围为 30 项 fix_*、10 项 v5/v51 专项及 smoke、e2e、full。两套向量 JSON 各逐项区分防护、正向候选、阻塞。真实 Chromium 390px/1440px 使用原生考试倒计时和实际入学操作，验证录取时学历未变、开始修读及刷新保持。
