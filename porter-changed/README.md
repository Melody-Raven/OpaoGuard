# Changed — RPG Maker VX → WebAssembly 移植记录

## 引擎判定
- `Game/Game.ini`: `Library=RGSS202E.dll` → RPG Maker **VX** (RGSS2)
- `Game/Game.rgss2a`: 标准 **RGSSAD v1** 归档（magic `RGSSAD\0\1`，key `0xDEADCAFE`）

## 最终方案（已验证可玩）
用 **mkxp-z**（活跃维护的 mkxp 分支，支持 RGSS1/2/3，内置 MRI Ruby）的
**libretro Emscripten 构建**，由 [Nostalgist.js](https://nostalgist.js.org/) 加载运行。
早期尝试的 mkxp-web 使用 mruby，只支持 RGSS1；VX 的 `Window#openness`、
`WindowVX`、`TilemapVX` 等 API 缺失，标题画面直接异常黑屏，已弃用。

## 处理步骤
1. 解包 `Game.rgss2a`（`unpack.rb`），得到 `Data/`、`Graphics/`、`Audio/`、`Fonts/`
2. 脚本改动（基于原始 `Scripts.rvdata.bak`）
   - `Screen` / `Save` / `steam`：整段禁用（浏览器构建不支持 Win32API）
   - `Scene_Title`：移除语言切换与 Steam 菜单入口
   - 继续游戏检查改为 `FileTest.exist?("SaveN.rvdata")`
3. 资源精简
   - 仅保留简体中文数据库（`Data/` 根目录），移除 `Data2`–`Data11` 语言包
   - BGM 的 WAV 全部转成 OGG（77MB → 8.6MB，mkxp-z 按同名不同扩展名检索）
4. 字体
   - 原 `SourceHanSansK-Normal.ttf` 是 CFF/OTF 轮廓，在当前 wasm 的 FreeType 构建中
     无法打开（`failed to load font`），同样会导致黑屏
   - 换成 TrueType 的文泉驿正黑，并把 family name 改为 `Source Han Sans K Normal`，
     与游戏 `Font.default_name` 匹配
5. 打包
   - 目录根放 `Game.ini`，用 `zip -0 -r` 打包为 `changed.mkxpz`（store，约 39MB）
   - 加 mkxp-z 核心 wasm（约 43MB），首次进入共需下载约 82MB，之后走缓存
6. 前端与门户接入
   - Nostalgist.js 构建产物直接放在 `public/games/coi/`（assets / wasm / changed.mkxpz）
   - 多线程 wasm 需要 `SharedArrayBuffer`，页面通过 `coi-serviceworker` 开启跨源隔离
   - `public/games/coi/play.html` 是与门户同款的隔离播放页：侧栏保留，
     游戏画布直接铺在主区域（不是 iframe），点击侧栏即在同一标签内打开
   - 普通门户 `public/games/` 不开启隔离，千恋的跨域 iframe 不受影响

## 已验证
- [x] 标题画面 / 中文字体
- [x] 开场演出 → 地图与角色移动
- [x] 无 Ruby 异常（控制台无 `mkxp-z exception`）
- [x] 隔离播放页 `crossOriginIsolated = true`，标题画面与触摸按键正常
- [x] 门户侧栏 / 移动端抽屉 / 游戏卡片均出现 Changed
