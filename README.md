# LOL 国服战绩查询 · WeGame 网页版 Demo

本版替换了上一版 LCU / Node.js 实现，改为 WeGame 网页同源 API。无需英雄联盟或 WeGame 桌面客户端，无需 Node.js、npm、API Key 或数据库；需要正常的 WeGame 网页登录状态。

## 安装（Windows Chrome / Edge）

1. 在浏览器官方扩展商店安装 Tampermonkey（篡改猴）或 ScriptCat（脚本猫）。
2. 打开扩展管理面板，创建新用户脚本，把 `lol-wegame.user.js` 的全部文本复制进去，保存。也可以使用脚本管理器的本地导入功能。只安装自己信任的脚本。若 Chrome / Edge 提示需允许用户脚本执行，按扩展的正常设置开启。
3. 打开 https://www.wegame.com.cn/ 并用官方登录入口登录自己的 QQ 账号。也可双击 `open-wegame.bat` 打开官网。
4. 刷新网页，右下角点击「LOL 战绩查询」。输入自己游戏昵称，选定角色/大区，点击「查询战绩」。若仅找到一个角色，会自动查询第一页。
5. 查看结果、胜率、场均 K/D/A、分页和原始 JSON。

## 接口

同源 POST `/api/v1/wegame.pallas.game.LolBattle/SearchPlayer` 与 `GetBattleList`；请求格式参考公开社区项目 https://github.com/zhongyu0306/MyAstrBot/blob/main/lol_utils.py 。网页同源方案参考 https://github.com/entyr233/lol-record-helper 。本 Demo 是独立实现。

浏览器自己随同源请求附带登录会话。脚本不读取、导出或保存 Cookie，不请求第三方域名，不修改官网登录状态，不发送 QQ 密码。不提供批量采集、绕过人机验证或隐私限制的功能。仅查询自己或有权访问的公开/授权战绩。

## 排错

- 没有按钮：检查脚本是否启用、用户脚本执行权限、网址是否为 `https://www.wegame.com.cn/` 或 `https://wegame.com.cn/`，然后刷新。
- 8000102 / 8025009：可能需要在官网重新登录。
- 8000120：可能需要使用官网的人机验证；Demo 不会自动绕过。
- SearchPlayer / GetBattleList 返回其他错误：可能是权限、服务变更或接口限制；记录错误码和错误文字即可，不要分享 Cookie 或登录票据。
- 名称映射不完整：未内置的英雄、大区、模式显示对应 ID。胜率和场均 KDA 仅计算当前页。

## 验证范围

`node test.cjs`（仅开发者可选）使用模拟响应验证接口请求字段、战绩解析和错误处理；不是国服真实账号测试。接口是未正式开放的内部服务，可能随时变化。需要你正常登录官网后验证。当前未实现单局详情接口、匿名查询及跨账号登录授权。
