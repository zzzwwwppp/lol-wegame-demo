# 峡谷战绩 · WeGame 独立网站 Demo

Vue 3 + Vite 前端，NestJS 后端。用户打开网站即可使用查询界面，不需要油猴、英雄联盟或 WeGame 客户端。当前为第一阶段原型，默认模拟数据，不代表真实玩家战绩。

## 快速开始（Windows）

需要 Node.js 22.12+（含 npm）。在项目目录双击 `start-web.bat`，或执行：

```bash
npm install
npm run build
npm start
```

浏览器打开 http://127.0.0.1:18765 ，输入任意测试昵称，选择大区，点击查询战绩。支持手机尺寸响应式布局；默认只监听本机。

开发模式：两个终端分别运行 `npm run dev:api` 与 `npm run dev`，访问 http://127.0.0.1:5173 。`npm test` 运行后端纯逻辑单元测试，无需依赖安装；`node test.cjs` 运行原油猴脚本模拟测试。

## 数据源与真实接口验证

- `mock`：默认模式，不请求 WeGame，明确显示模拟数据，包含搜索、分页及统计。
- `live`：仅限本机验证，需要 WeGame 允许服务端使用的授权凭证和相应的数据访问许可。当前没有取得正式数据授权，真实接口尚未验证。不得把个人登录会话作为面向公众的数据代理。

只有获得上述授权后，复制 `.env.example` 为 `.env`，设置 `WEGAME_MODE=live`、`WEGAME_AUTHORIZED=true`，并在本机私有环境中配置 `WEGAME_COOKIE`（服务允许用于此用途的授权凭证）。重启后端。不要将任何凭证发给他人、输入前端、提交 GitHub；`.env` 已忽略。未配置时返回明确错误，不回退为模拟数据。该配置项不是官方授权接口或获取授权的方法。

服务端仅向固定 WeGame 域名请求社区记录的 `SearchPlayer` 和 `GetBattleList`，参考 https://github.com/zhongyu0306/MyAstrBot/blob/main/lol_utils.py 。接口未正式公开，可能变化；遇登录失效、人机验证、查询权限限制或限流时停止并提示，通过官方授权渠道处理。不包含自动登录、验证码绕过、批量采集或代理轮换功能。真实模式绑定 127.0.0.1，限制请求频率，不允许跨站请求；不返回原始授权凭证或上游角色标识。公开上线需要另行取得适用于多用户服务的正式授权并完善安全、隐私与限流。真实授权是否支持此种部署尚未确认。

## 接口

- `GET /api/status`：模式、配置状态。
- `POST /api/search`：`{"nickname":"Demo"}`，返回玩家和临时选择标识。
- `POST /api/matches`：`{"handle":"上一步返回的 handle","count":10,"offset":0}`，返回战绩、当前页统计及分页信息。标识 10 分钟失效；每页仅支持 5/10/20 场，最多偏移 100。

本阶段不接 Redis 或 PostgreSQL；只在内存保存短期角色选择标识。英雄、大区、模式名称映射不完整时显示 ID。胜率和场均 K/D/A 只统计当前页，缺失字段显示未知。旧版 `lol-wegame.user.js`、`open-wegame.bat`、`test.cjs` 保留用于对照测试，独立网站不需要它们。
