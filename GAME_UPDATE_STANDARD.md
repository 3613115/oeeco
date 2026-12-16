# OEECO 游戏轻量更新与回滚

在生产基线的独立工作树中使用 Node.js 24 和 `npm ci`。首次安装后复用依赖。默认命令只构建、测试和写本地记录。获得发布授权后才使用 `--deploy` 或 `--rollback`。

| 改动范围 | 本地命令 | 发布目标 |
|---|---|---|
| 单游戏画面、静态文件、客户端 | `npm run game:update -- hopscape web` | Vercel |
| GLOWTAIL 服务器、房间数值 | `npm run game:update -- glowtail server` | Railway 的 `glowtail-accounts` |
| 网站公共代码和共享依赖 | `npm run game:update -- platform web` | Vercel，检查所有站内入口与类型 |
| 同时由前端和房间使用的规则、协议、依赖 | 分别检查对应的 web 和 server | 两端均发布。先确认兼容性，避免新旧客户端对同一规则作出不同预测 |

按游戏替换命令中的标识。六个原生游戏为 `glowtail`、`hopscape`、`updraft`、`prism-relay`、`little-harbor` 和 `thimble-greens`。另有 `orbital-salvage` 和 `one-button-dodge`，检查组件渲染。外部的 `collector` 与 `neon-drift-dodge` 只构建和验证本站入口与预览资源，游戏本体由各自的 GitHub Pages 仓库发布、回退。

## 改一个服务器数值

```sh
npm run game:update -- glowtail server --set=WAIT_SECONDS=25
npm run game:rehearse
```

首条命令校验参数、生成账号包、跑服务端测试、在回环地址检查 `/ready` 并加入真实 Timed 大厅。第二条命令在本地用默认包、25 秒包和保留的默认包演练恢复。均不需数据库或云凭据。

参数表在 [tuning.ts](server/glowtail/tuning.ts)。直接启动服务时可用 `GLOW_TUNE_` 加下列名称覆盖。未设置时采用默认值，未知项、非十进制正整数、越界值和大于总等待时间的倒计时会阻止启动。

| 名称 | 默认值 | 范围 |
|---|---:|---:|
| WAIT_SECONDS | 30 | 10–90 |
| COUNTDOWN_SECONDS | 10 | 3–30 |
| RECONNECT_SECONDS | 15 | 15–45 |
| MESSAGES_PER_SECOND | 72 | 60–120 |
| REACTION_MS | 1000 | 500–5000 |
| REPORT_MS | 5000 | 3000–30000 |
| ACTION_MS | 150 | 100–500 |

速度、Boost、掉落、拾取、30 Hz 模拟、20 Hz 同步、100 ms 回溯与 300 ms 历史均不接受环境覆盖。

## 发布已批准的版本

使用已提交且干净的工作树。以下命令会切换生产。先让现有玩家结束对局，单实例更换可能中断房间。

- **Railway** 使用已登录的 Railway CLI，必要时用 `RAILWAY_BIN` 指向可执行文件。项目的服务端凭据继续留在 Railway。账号服务采用定向上传，避免整仓构建和游客服联动。只发送 `Dockerfile` 和 `server.cjs`。确认当前部署可回退后，按构建、测试、上传、部署 ID、配置指纹、`/ready` 和 `/scores` 顺序验证。
- **Vercel** 复用 Git 集成生成的同一 SHA、已 READY、尚未绑定生产域名的 Production 构建，设置仅供本机进程使用的 `VERCEL_TOKEN`。可用 [暂存生产构建](https://vercel.com/docs/cli/deploy#skip-domain) 避免提前切域。脚本校验项目、提交和差异范围，再切换域名并检查目录和游戏页。站点由 Next.js 整体构建，单游戏命令只运行该游戏的本地检查。切换或回退会影响整站版本。

```sh
npm run game:update -- glowtail server --set=WAIT_SECONDS=25 --deploy
npm run game:update -- hopscape web --deploy=dpl_REPLACE
```

只执行对应目标的命令。参数发布用 `--set` 生成版本内的环境默认值，沿用上次成功的其他覆盖。用 `--set=WAIT_SECONDS=default` 恢复默认。勿同时配置同名 Railway 变量，以免运行值覆盖镜像值。普通代码更新可省略 `--set`。这些命令不推送 Git、不运行 SQL、不管理付费资源。

## 记录与回滚

每次运行写入 `.tools/game-updates/<版本>/update.json`，包含时间、提交、改动文件、参数、测试步骤和前后部署 ID。本地检查没有云 ID。保管该目录以及 `.tools/glowtail/accounts-*` 构建包，换工作树或交接时一并保留最近成功的记录与包。云平台有保留期限，发布前检查上一版仍可用。

失败先核对实际上线的 ID。若旧版仍在服务，无需回滚。若新版已经接管，以下参数使用**当前**部署 ID。脚本从记录选取上一版，拒绝过期或跨游戏请求，恢复后复查 ID 和健康状态。

```sh
npm run game:update -- glowtail server --rollback=CURRENT_RAILWAY_ID
npm run game:update -- hopscape web --rollback=dpl_CURRENT
```

记录缺失、云构建失效或有并行部署时，先停止切换。按记录核对 Railway 的上一成功部署或 Vercel 项目历史，必要时从原 SHA 和参数重建。禁止用重新部署最新版本代替回退。
