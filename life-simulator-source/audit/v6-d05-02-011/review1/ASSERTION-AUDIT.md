# 011 第一轮回归断言审计

批准依据为已批准的 [009 正式任务书](../../../project-management/tasks/TASK-20261214-009.md) 的 B（免费卡定级）与 D（M01 时间、M02 成长）。010 基线中已经实现这些行为，011 的引擎代码没有变更。仓库历史测试文件保持原样。适配只作用于运行时临时副本，`tests/reg011-expectations.json` 保留六处逐字映射，替换前校验恰好匹配一处。两种运行均重定向证据路径与本地端口。

| 文件 | 原始断言 | 适配后断言 | 批准与证据 |
|---|---|---|---|
| 005.js | 已选绘画卡 before、actual、fixture 为 0、1、2 | 精确 0、1.1、2.1；未选卡原断言维持 | B+D。普通 T062 有 0.1 成长；lab/talent.js 的旧夹具额外 +1 保持，所以总数随真实基线变化。夹具不等于业务收益 |
| 007.js | 预留时间差严格等于行动原价 | 无卡与非 M01 匹配项仍精确等于原价。测试构造的 T001/T002/T006 普通卡匹配行动验原价 × 0.7，取百分位 | D。005/007 之前的账户、流水、学历、岗位等严格相等断言原样执行 |
| 007.js | 免费卡 rank 全为 null | 严格断言六张卡五 common、一 uncommon | B。A009.js 另验三组、种子复现与跨组去重 |
| browser005.py | 显示绘画 0→1，额外 +0 | 显示绘画 0→1.1，额外 +0.1 | B+D，固定种子与实际选卡不变 |
| browser005.py | 夹具显示 2 | 夹具显示 2.1 | lab/talent.js 派生量，基线 +1，夹具隔离要求保持 |
| browser007.py | 绘画 1 且卡片均无等级 | 绘画严格等于 1.1，精确核对种子 15 的 T057 优质、T084 与 T062 普通及未觉醒字段 | B+D。保留刷新、存档及独立 QA 档的原有断言 |

本轮对这四组分别运行原始断言与 009 适配断言。原始运行在当前 011 候选源码上执行，重现 009 已知预期差异。原始失败保存在 original/，适配目录 adapted/ 存全部历史组与 009 专项。早期原始浏览器断言失败后，未到达后续夹具断言。适配通过须运行到原有末尾。

```sh
d=../audit/v6-d05-02-011/review1
python tests/reg011.py --original --output "$d/original" 005.js 007.js browser005.py browser007.py
python tests/reg011.py --output "$d/adapted"
python tests/reg011.py --output "$d/adapted" A009.js learn009.js people009.js trade009.js D009.js audit009.py tabs009.py legacy009.py ordinary009.py browser009.py select009.py
python tests/runner011_test.py
```
