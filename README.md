<div align="center">

<img src="assets/logo.svg" alt="小小科技" width="112" />

# 小小科技

**一个密钥接入多家模型的 AI API 网关**

改一个地址就能用 · 每次调用都有账 · 账号出错自动切换

[快速开始](#部署) · [本地开发](#本地开发) · [许可证](#许可证与来源)

[![CI](https://github.com/Shamnick/Xiaoxiao-AI-Arena/actions/workflows/backend-ci.yml/badge.svg)](https://github.com/Shamnick/Xiaoxiao-AI-Arena/actions/workflows/backend-ci.yml)
[![License](https://img.shields.io/badge/license-LGPL--3.0-7c3aed)](LICENSE)

</div>

小小科技把多个 AI 模型账号汇集成统一的 API 接口，负责密钥分发、用量计费、账号调度和额度控制。它是 [Sub2API](https://github.com/Wei-Shaw/sub2api) 的修改版，网关能力来自原项目，界面和下面这些功能是本项目自己做的。

## 和原版有什么不同

| 功能 | 说明 |
| --- | --- |
| 新首页 | 深空底色配青与品红霓虹，立体光丝和粒子网络随滚动变换形态。访客可以看请求经过的终端演示、点击体验故障切换，再看三步接入说明 |
| 创作台 | 在网页里直接对话、画图、做视频和生成语音，可以放参考图、首尾帧、视频和音频素材。支持 OpenAI、Anthropic、Gemini、Grok 和 Seedance 的接口格式；视频还支持 `/v1/videos` 统一接口，可接入 Kling、Wan、MiniMax、PixVerse 等模型；语音支持 `/v1/audio/speech`、`/v1/audio/transcriptions` 和 `/v1/music`，可用于语音合成、语音转文字和音乐生成。图像、视频和语音的参数都按所选模型自动切换，直接点选；作品多了按日期分组、支持筛选和批量清理。每次生成都能查看对应的代码 |
| 公开页面 | 模型广场和 API 文档不登录也能看。模型广场可以在系统设置里关闭 |
| 新界面 | 自己的品牌图形、配色和字体，重做了登录页、用户端和管理后台，全站使用深色界面 |
| 独立更新源 | 默认不连接上游仓库，也不会被上游版本覆盖。设置自己的仓库后才启用在线更新 |
| 本地构建部署 | Docker Compose 默认用当前源码构建镜像 |

## 网关能力

以下能力来自 Sub2API：

- 统一接入 Claude、OpenAI、Gemini 等平台，兼容 OpenAI 和 Anthropic 接口格式
- 多账号调度、会话保持和故障切换
- 按 token 计费，支持分组倍率、余额和订阅
- 为每个密钥单独设置额度、有效期和限速
- 用户、分组、账号、渠道监控和运维管理后台

## 使用前请注意

- 接入订阅账号可能违反上游服务商的条款，请先自行确认。由此产生的风险由使用者承担。
- 请遵守所在地区的法律法规。
- 管理员首次进入后台时需要阅读并确认[合规协议](docs/legal/admin-compliance.zh.md)。协议保留了 Sub2API 原文，应由实际运营者本人确认。

## 部署

需要 Docker 和 Docker Compose。

```bash
git clone https://github.com/Shamnick/Xiaoxiao-AI-Arena.git
cd Xiaoxiao-AI-Arena/deploy
cp .env.example .env
chmod 600 .env
# 编辑 .env，至少填写 POSTGRES_PASSWORD、JWT_SECRET 和 TOTP_ENCRYPTION_KEY
# 后两项可用 openssl rand -hex 32 分别生成
docker compose -f docker-compose.local.yml up -d
```

首次启动会从源码构建镜像。完成后打开 `http://localhost:8080`。没有设置管理员密码时，可在日志里查看自动生成的密码：

```bash
docker compose -f docker-compose.local.yml logs xiaoxiao | grep "Generated admin"
```

数据保存在 `deploy/` 下的 `data`、`postgres_data` 和 `redis_data` 目录。更多配置见 [部署文档](deploy/README.md) 和 [配置示例](deploy/config.example.yaml)。

### 启用在线更新

仓库发布第一个 Release 之后，设置环境变量即可启用：

```bash
UPDATE_REPO=Shamnick/Xiaoxiao-AI-Arena
```

留空时，后台会显示“未启用在线更新”。

## 本地开发

需要 Go（版本见 `backend/go.mod`）、Node.js、pnpm 10、PostgreSQL 15+ 和 Redis 7+。

```bash
# 构建前端，产物会写入 backend/internal/web/dist
cd frontend
pnpm install
pnpm run build

# 构建并启动后端
cd ../backend
go build -tags embed -o bin/server ./cmd/server
mkdir -p data
DATA_DIR="$PWD/data" ./bin/server
```

首次打开页面时按安装向导填写数据库和 Redis 信息。

```bash
# 测试
cd frontend && npx vitest run
cd backend && go test -tags unit ./...
```

| 目录 | 内容 |
| --- | --- |
| `frontend/src/components/brand` | 品牌图形和首页 |
| `backend` | 网关、计费、调度和管理接口 |
| `deploy` | Docker、systemd 和配置示例 |
| `docs/upstream` | Sub2API 原版 README 存档 |

命名已统一为 `xiaoxiao`（镜像、二进制、systemd 服务、Compose 服务与容器等）。环境变量优先读取 `XIAOXIAO_*` 并兼容旧的 `SUB2API_*`，插件协议字段（如 `requires.sub2api`、`sub2api.plugin.*`）、`/v1/sub2api/billing` 端点和 datamanagement socket 路径因兼容需要保留。

## 许可证与来源

本项目基于 [Wei-Shaw/sub2api](https://github.com/Wei-Shaw/sub2api) 修改，采用 [LGPL-3.0](LICENSE) 许可证。原项目版权归原作者所有：

> Copyright (c) 2026 Wesley Liddick

分发本项目或其修改版时，请保留许可证、版权声明和修改说明，并按 LGPL-3.0 提供相应源码。原版说明见 [英文](docs/upstream/README.md)、[中文](docs/upstream/README_CN.md) 和 [日文](docs/upstream/README_JA.md)。
