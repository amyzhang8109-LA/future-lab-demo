# DEV-TASK.md

## Issue #6 原文

从最新 origin/v6-rearchitecture 新建 dev/gameplay-001，记录SHA。PR5 a12950d 尚未合并，禁止复制或合并PR4/5，复用目标分支实际接口，隔离视图适配并报告潜在冲突。缺依赖只阻塞对应项。先基线测试，再实现只读视图、交互、跨年、测试。将本单六节及实现差异归档至 life-simulator-source/design/V6-D05/gameplay/GAMEPLAY-001/ 对应六份文件。零额外费用，不新增或手动触发Actions，不改CI、main、gh-pages，不合并部署。推送前核既有检查费用，不能确认则先本地交付并报阻塞。

## 本次实现对照

实际基线 4f1c3d8a9eec2e3ad46548a2741e070a40eb4107。PR4/5 独立保留。试玩从 v6-v1 静态本地入口启动。
