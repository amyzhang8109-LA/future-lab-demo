"""Report actual executable coverage separately from draft action contracts."""
import csv
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
rows = json.loads((root / "data/v51-module-v1/actions.json").read_text())
contracts = {
    "ACT001": ("applyAnnualStudy", "在读且有真实学习安排", "年度学习时数", "studyEffort、studyPace", "dualGrowth", "", "年度学习结算", "study:年份", "v51_causal.js", "V5.1 实验"),
    "ACT050": ("school-project-full", "符合 DEC011 门控的同学和玩家", "该年学习时间被挤占", "学习投入、合作承诺及共同回忆", "dualGrowth", "", "decisionSettleDue", "decision:决策ID", "v51_dec011_parallel.js", "测试"),
    "ACT051": ("school-project-limited", "符合 DEC011 门控的同学和玩家", "该年部分学习时间", "学习投入、有限合作及共同回忆", "dualGrowth", "", "decisionSettleDue", "decision:决策ID", "v51_dec011_parallel.js", "测试"),
}
for key,label in {"ACT002":"奥数","ACT004":"英语","ACT052":"通用兴趣","ACT053":"艺术","ACT055":"机器人","ACT056":"编程","ACT057":"体育"}.items():
    contracts[key] = ("settleInterestPayment",f"玩家已有{label}课程且通过年度续费资格","一学年、实际学费",
                      "cash、interests、课程进度", "dualCoursePractice", "recordMoney",
                      "settleInterests、PATH-11", "course:课程:年份",
                      "真实英语课用例" if key=="ACT004" else "共用续费实现，逐子类待测","V5.1 实验")
path_a = {
    "ACT008": ("mgResolveGaokao","现有高考资格；停考年份进入原有分流","考试表现","完成真实试卷；保留考试原参数","考试登记"),
    "ACT009": ("v52Admission","来源为当场考试结果，只适用于普通本科/专科路线","随原教育结算","收到录取；保留原考试前的最高已完成学历","录取登记"),
    "ACT010": ("v52FinishEducation","已入学、在读且完成修读窗口","原四年路径或三年专科","毕业时授予已完成学历；已退学不得毕业","毕业登记"),
    "ACT012": ("v52JobApplication","已毕业，原生职业地区、学历及年代门控","原面试过程","申请来源、单位性质和岗位；职业收入不变","申请登记"),
    "ACT013": ("v52JobStarted","原生结算已产生实际工作和收入","由原结算处理","薪资和岗位由原引擎结算；记录关联申请","入职登记"),
}
with (root / "acceptance/v52/action-inventory.csv").open("w",newline="",encoding="utf-8-sig") as out:
    writer=csv.writer(out,lineterminator="\n")
    writer.writerow(("行动ID","名称","已定义","执行函数","主体","资格","成本与耗时","成功处理","失败处理",
                     "实际字段","天赋入口","经济入口","账本","后续","防重复键","实现","测试","启用"))
    for row in rows:
        bound=contracts.get(row["id"])
        if bound:
            fn,gate,cost,fields,talent,money,follow,key,test,mode=bound
            writer.writerow((row["id"],row["name"],"是",fn,"玩家",gate,cost,row["success"],
              "校验失败拒绝；试验事务写入失败回滚",fields,talent,money,"causalV51",follow,key,"是",test,mode))
        elif (root/"path-a-runtime.js").exists() and row["id"] in path_a:
            fn,gate,cost,fields,follow=path_a[row["id"]]
            writer.writerow((row["id"],row["name"],"是",fn,"玩家",gate,cost,row["success"],
              "资格失效或退出不产生成功收据",fields,"原生","年度结算","educationV52",follow,
              "educationV52.steps 按阶段唯一","是","v52_path_a.js","V5.2 实验"))
        else:
            writer.writerow((row["id"],row["name"],"是","","待适配",row["eligibility"],row["cost"],row["success"],
              row["failure"],"待适配","","","","","待适配","否","未测试","否"))
assert len(rows)==75
