# 峡谷战绩 2.1 · 国服查询工具

由一台主机运行 Vue 3 + NestJS，访客使用现代浏览器。默认模拟，支持管理员导入已获准展示的战绩。**没有验证国服实时查询，也没有自动从 WeGame 获取文件。**

## Windows 快速试用

主机安装带 npm 的 Node.js 22.12+，解压后双击 start-web.bat。首次联网安装依赖，构建后启动。打开 http://127.0.0.1:18765 ，输入任意昵称，选择角色并查询。关闭窗口或按 Ctrl+C 停止。升级依赖或安装不完整时，在项目目录执行以下命令。

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd start
```

## 试用文件战绩

停止服务。在新解压目录的 PowerShell 中执行以下命令。已有配置或数据时请直接编辑原文件，避免覆盖。

```powershell
if (!(Test-Path data/matches.json)) { Copy-Item data/example.json data/matches.json }
if (!(Test-Path .env)) { "WEGAME_MODE=snapshot" | Set-Content .env -Encoding ascii }
npm.cmd start
```

搜索 **示例#001**，应有两场、一胜一负。可自行按 data/example.json 整理获授权记录，更新后重启。文件是本项目格式，不能直接导入任意 WeGame 原始响应。请勿放入账号凭证或个人标识。

- UTF-8 JSON，最大 5 MiB。players 数组每项需要 name（1–80 字符）、area（正整数）、battles（最新在前，0–100 场）。level 可选。完整昵称匹配，忽略首尾空格和英文大小写。同名最多 30 个大区，同区同名不可重复。
- 对局需要 champion_id 正整数。可选 win 为 true/false，game_start_time 为 Unix 秒或毫秒，game_time_played 为秒，game_queue_id、kills、deaths、assists 为非负整数。缺失胜负不计胜率，K/D/A 仅统计三项齐全的记录。映射表有限，请核对区服、英雄及模式。
- 文件缺失或格式错误时启动失败，检查报错指向的数组位置。没有匹配时返回空列表，绝不补模拟数据。

## 一台主机供多人使用

只在可信、隔离的局域网使用。先用 ipconfig 查看主机 IPv4，把下列示例地址换成主机实际地址。在 .env 中配置并重启。模拟模式只需 mock 和 HOST。

```ini
WEGAME_MODE=snapshot
HOST=192.168.1.20
PORT=18765
ALLOW_LAN_SNAPSHOT=true
```

其他设备访问 http://192.168.1.20:18765 。主机需保持运行。连接失败时检查同网段、无线隔离及 Windows 防火墙，仅在专用网络向可信设备允许 TCP 18765。没有用户认证或 TLS，所有可连接的人都能按昵称查询文件内记录。不要公开到互联网，不要共享项目目录或转发 live 端口。恢复单机请改 HOST=127.0.0.1 并移除共享开关。

## WeGame 真实查询边界

[官方社区](https://www.wegame.com.cn/lol/)展示“战绩查询”入口。网页链接仅打开官网，不传入昵称或读取结果。[Riot 路由表](https://developer.riotgames.com/docs/lol)未列国服平台。仓库的 SearchPlayer、GetBattleList 来自[社区示例](https://github.com/zhongyu0306/MyAstrBot/blob/main/lol_utils.py)，没有确认其公开许可、响应结构、登录方式或客户端要求。

保留原有 live 仅供获准的本机联调。必须先确认平台允许此服务端用途、请求格式和凭证类型，否则保持关闭。若获准，在 .env 设置 WEGAME_MODE=live、HOST=127.0.0.1、WEGAME_AUTHORIZED=true 和平台许可的 WEGAME_COOKIE。不要使用个人登录会话做代理，不要发送或提交凭证。ready 只表示配置齐全。每分钟最多 12 次上游请求，单次超时 15 秒。拒绝访问、授权过期、验证或限流时停止测试，联系平台。不会自动降级到模拟。

### Windows 验收

1. 在未安装脚本、关闭 WeGame 与游戏的情况下，先验证模拟和文件查询，再用同网手机测试主机地址。
2. 打开官方社区，按页面要求登录，尝试本人可见战绩。依次比较客户端全关、只启动并登录 WeGame、再启动 LOL 客户端三种状态。记录浏览器登录状态、时间、区服、是否要求跳转客户端。官网能查仅能证明官网场景。
3. 仅在得到上述服务端许可后，用同一角色在本机 live 对照最近 5 场的时间、胜负、英雄、KDA 和分页。分开记录搜索与战绩查询的错误码，勿记录凭证。未取得多用户许可之前不开放实时共享。

## 开发与测试

npm test 执行离线网关测试，node test.cjs 执行旧脚本模拟测试。npm run build 构建。开发时分别运行 npm run dev:api 与 npm run dev，使用默认本机地址和 5173 前端端口。旧油猴脚本与 open-wegame.bat 均无需运行。

GET /api/status 返回模式和配置状态。POST /api/search 接受 JSON {"nickname":"示例#001"}，返回 players。POST /api/matches 接受 {"handle":"搜索返回的临时标识","count":5,"offset":0}。标识有效 10 分钟，最多保留 512 个，重启或被淘汰后请重新搜索。每页 5/10/20 条，偏移为页大小的倍数且不超过 100。统计仅针对当前页。
