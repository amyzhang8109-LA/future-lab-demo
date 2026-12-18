# 011 产品静态审查 — PARTIAL / HOLD
PR5 head 31b759a93089936ea5307ad4945379efb3618bab. 已读报告、PR文件差异、catalog011.mjs、reg011.py、bindings.csv、activity.js、engine/life.js。未独立运行测试。PR评论仅Vercel，无独立QA报告。
范围初审符合：只读目录/UI，31静态、72禁用、11元数据；不等于运行验收。
F01 P1 reg011.py 子进程非零仅print，未汇总退出失败。要求注入失败用例验证运行器非零退出，保留全部日志。
F02 P1 bindings.csv 28动态入口缺QUIT（engine/life.js存在），逐项核对命令、UI、处理器、资格、报价及回执；控制命令另列，不扩大玩法。普通/QA可达明确。
F03 P1 reg011.py 四组历史断言替换，报告已披露；核对批准依据、原始与适配结果分列，不能称未修改测试。未证明断言错误。
A01/A05 PARTIAL，其余仅静态范围审查或开发自测待复验。010 PR4仍未合并，Safari未测。建议同PR修复，人工转交，独立QA最终SHA验收。禁止合并、发布、第二批派单。