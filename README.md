# LOL 国服战绩查询 · WeGame 网页版 Demo

通过 WeGame 网页同源接口查询有权访问的国服战绩，无需启动英雄联盟或 WeGame 桌面客户端。使用正常的 WeGame 官网登录状态。

## 安装

1. 安装 Tampermonkey 或 ScriptCat 浏览器扩展。
2. 导入 `lol-wegame.user.js` 并启用。
3. 打开 https://www.wegame.com.cn/ ，正常登录并刷新网页。
4. 点击右下角「LOL 战绩查询」，搜索昵称、选择大区并查询战绩。

## 接口与测试

使用同源 POST `SearchPlayer` 和 `GetBattleList`。不读取、保存或上传 Cookie，不绕过验证。运行 `node test.cjs` 可执行模拟测试；真实国服接口需登录后验证。

非公开接口可能变更，访问受账号授权与平台限制。