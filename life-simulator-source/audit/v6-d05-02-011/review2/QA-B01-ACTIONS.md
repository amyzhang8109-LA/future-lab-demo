# QA-B01 GitHub Actions 可行性方案

**具备零额外费用的实施路径，独立浏览器验收仍为 BLOCKED。** 已通过 GitHub API 确认为公开仓库，现有 Source checks 在标准 ubuntu-latest 上有成功的 pull_request 和 push 记录。仓库 Actions 管理设置 API 对当前凭据返回 HTTP 403。本次没有修改工作流，也没有在 Actions 上安装或启动 Chromium。独立 QA 所遇的二进制缺失及安装 403 仍需在 runner 上实测。[能力核查原始输出](ci-feasibility.log)

GitHub 对公开仓库的标准托管 runner 不收 Actions 运行分钟费。开始前由仓库管理员确认仍是公开仓库、使用标准 Ubuntu runner、依赖下载获准、没有额外计费资源。产物留存使用仓库现有免费额度，先查余额，无法确认免费时在日志留退出表，暂停上传或执行。采用短期小体积证据，禁止购买大规格 runner、外部浏览器服务和额外存储。[GitHub Actions 计费](https://docs.github.com/en/billing/concepts/product-billing/github-actions)

## 获批后的一次性独立复验

1. 独立 QA 使用已授权的测试工作流或由管理员批准一次性的测试分支配置。固定 PR #5 的完整 **head SHA**，核对 checkout 后 `git rev-parse HEAD`，保留历史 refs 供 legacy006、legacy009 和 OLD009 路线的 `git show`。给 workflow 仅 `contents: read`，禁止向测试进程注入写凭据。使用标准 Ubuntu Linux、Node 24、Python 3，设置 30 分钟上限。此项需要另行批准 workflow 入口，现有工作流只跑 backend 与 mobile。
2. 锁定 Python Playwright 与对应 Chromium 版本。首选 `python -m playwright install --with-deps chromium`。先运行 `chromium.launch()` 的只读探针并记录 Playwright 版本、二进制路径、Chromium 版本和 HTTP 状态。现有脚本固定 `/usr/bin/chromium`，可在临时 runner 建立指向 Playwright 完整 Chromium 可执行文件的软链，或经批准为测试入口增加路径参数。不得链接不适用的占位程序。若下载安装仍报 403，记录 URL 和阶段，评估预装且版本可验证的 runner Chromium 或官方固定版本 Playwright 镜像是否可用，继续失败则保留 BLOCKED。[Playwright CI 指南](https://playwright.dev/python/docs/ci)
3. 在 runner 内从同一 checkout 的 v6-v1 启动 `python -m http.server 3011 --bind 127.0.0.1`，等 HTTP 成功并验证 head 标识。补充脚本原配端口 3000 由 reg011 重定向。不使用云浏览器访问 runner 内网。保持真实浏览器 profile、IndexedDB 和 CDP，禁止用内存替身替代。旧档从基线代码生成，受控配额及真磁盘耗尽分开报告。

| 证据任务 | 命令或用例 |
|---|---|
| 历史浏览器 9 组 | `python tests/reg011.py --output "$d/history" browser004.py browser005.py browser006.py legacy006.py browser007.py picker007.py browser008.py tabs008.py select008.py` |
| 009 浏览器 5 组 | `python tests/reg011.py --output "$d/009" tabs009.py legacy009.py ordinary009.py browser009.py select009.py`。tabs009 实际双标签，legacy009 实际升级 |
| 011 双宽与续玩 | `python -u tests/browser011.py`，390/1440 检查行动报价及刷新后读取真实 IndexedDB |
| 010 补充 3 组 | `python tests/reg011.py --output "$d/010" browser010.py quota010.py legend010.py`。quota010 的 Chromium CDP 受控配额拒写与恢复，browser010 的模拟故障另记 |
| 原始浏览器断言 | `python tests/reg011.py --original --output "$d/original" browser005.py browser007.py`。保留非零退出和确切失败点，不将启动失败归为已知产品预期差异。适配断言使用历史 9 组的独立输出 |
| P2-01 与引擎 | `node tests/market011.mjs`、`node tests/catalog011.mjs`、`node --test tests/ux.js` |

在 v6-v1 执行，`d` 指定本次独立审计输出目录。为每组保留 stdout/stderr、退出码、截图、runner 版本、checkout SHA 和 run URL；可通过 `if: always()` 保留失败证据，但适配组失败必须保留 job 红灯。原始组预期差异需人工核对，不能一律忽略。测试后由独立 QA 对照最终 head 出具报告。公开 URL 同 SHA、Safari 真机及用户试玩不由该 Chromium runner 覆盖。010 #4 问题继续独立保留。
