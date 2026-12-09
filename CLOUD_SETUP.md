# NextStep 云端源码说明

这个公开仓库来自用户上传的 V1.2 源码包。它包含 Expo SDK 58 移动端、FastAPI 后端和自动测试。**当前诊断是本地规则路径，尚未接入真实大模型。**

## 专家规则的边界

`backend/rules.private.json` 和专家原始资料不在公开仓库中。正常启动时需要由资料持有人将该文件单独放在 `backend/`，程序才会加载已确认规则目录。不要把这个文件、`.env`、用户数据库或访谈资料提交到公开仓库。

仅为了检查公开源码，可显式设置 `NEXTSTEP_DEMO_RULES=1`。此模式只生成 20 个规则编号，占位目录中没有专家原文或确认状态；`/health` 会返回 `rule_source: "demo_identifiers"`。它**不能作为专家规则导入完成的证明**。有私有规则文件时 `/health` 返回 `rule_source: "private_catalog"`。

## 安装及自动检查

使用 Python 3.13 与 Node.js 22：

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
mkdir -p tmp
(cd app && npm ci)
.venv/bin/python -m unittest discover -s backend -p 'test_*.py' -v
(cd app && npm run check)
```

源码测试在没有原始专家归档时会跳过溯源对照测试；其余 7 项仍运行。测试使用临时 SQLite 数据库及规则编号，不调用付费 API。

## 浏览器测试版

本仓库还提供独立的 GitHub Pages 交互演示。运行 `scripts/build-pages-demo.sh` 后，仅把 `.cache/pages-nextstep/` 下生成的静态文件放入 Pages 分支的 `nextstep-demo/`；不要上传 `backend/`、私有规则、数据库或 `.env`。该演示的对话、问题与行动只在访问者当前浏览器的 `localStorage` 中保存，不包含真实账户、多用户隔离或后端专家规则。这是手机界面的体验入口，不替代下文的后端联调。

网页沿用现有移动端界面与 API。先安装依赖、生成网页包，再启动后端；浏览器请求与 API 共用一个地址，无须单独配置 CORS。公开仓库没有私有专家目录，以下命令须显式使用规则编号演示模式，并只输入虚构测试资料：

```sh
(cd app && npx expo export --platform web --output-dir dist)
export NEXTSTEP_DEMO_RULES=1
export NEXTSTEP_DB="$PWD/data/web-demo.sqlite3"
.venv/bin/python -m uvicorn --app-dir backend server:app --host 0.0.0.0 --port 3000
```

云端环境需给端口 3000 配置**仅本人可访问的 HTTP Preview**，才能在自己的浏览器打开该环境的预览链接。仅克隆 GitHub 仓库不会自动生成在线测试地址；不要把 `localhost:3000` 当作给其他设备的链接。此网页测试版目前验证本地规则演示流程，不包含真实大模型或语音。

如需通过临时网络隧道给测试者访问，须另行授权后运行 `scripts/start-shared-demo.sh`。脚本要求至少 16 个字符的随机 `NEXTSTEP_DEMO_ACCESS_CODE`，只监听本机回环地址、使用独立的临时 SQLite 数据库，并拒绝加载私有规则目录。后端会要求先输入访问码，之后设置一小时有效的安全 Cookie；没有访问码的 API 请求会返回 401。访问码不等于完整的生产安全方案，隧道服务商会转发请求，测试者只能输入虚构资料。是否启用对外转发应由资料持有人单独决定。

## 本地手机联调

Mac 和 iPhone 在同一可信局域网时，先从系统网络设置查出 Mac 当前 IP，以下以 `192.168.20.165` **举例**，不可照搬旧地址。两个终端分别运行：

```sh
cd "/Volumes/Amy/创业项目/nextstep_rebuild"
source ./dev-env.sh
.venv/bin/python -m uvicorn --app-dir backend server:app --host 192.168.20.165 --port 8765
```

```sh
cd "/Volumes/Amy/创业项目/nextstep_rebuild"
source ./dev-env.sh
export REACT_NATIVE_PACKAGER_HOSTNAME=192.168.20.165
export EXPO_PUBLIC_NEXTSTEP_URL="http://$REACT_NATIVE_PACKAGER_HOSTNAME:8765"
curl -fsS "$EXPO_PUBLIC_NEXTSTEP_URL/health" && (cd app && npm start -- --go)
```

两处 IP 都换成 Mac 当下地址。先确认健康检查结果，再扫终端二维码。Expo Go 的登录账号需要与 Expo CLI 一致。局域网 HTTP 只用于开发。云端真机测试需要另行提供受保护的 HTTPS 后端和可访问的 Metro，不能仅靠 GitHub 仓库自动实现。

## 已验证范围

源码包中的共情逻辑支持七类明确的自述情绪；专业诊断仍核对事实、展示并列路径及权限边界。公开源码的自动测试覆盖账号隔离、对话行动闭环、共情与恢复。真机上的 V1.2 共情体验和语音功能仍待验证或开发。`README.md` 中列出当前功能状态。
