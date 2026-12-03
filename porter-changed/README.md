# Changed — RPG Maker VX → WebAssembly 移植记录

## 引擎判定
- `Game/Game.ini`: `Library=RGSS202E.dll` → RPG Maker **VX** (RGSS2)
- `Game/Game.rgss2a`: 标准 **RGSSAD v1** 归档（magic `RGSSAD\0\1`，key `0xDEADCAFE`）

## 最终方案（可用）
用 **mkxp-z**（活跃维护的 mkxp 分支，支持 RGSS1/2/3，内置 MRI Ruby）的
**libretro Emscripten 构建**，由 [Nostalgist.js](https://nostalgist.js.org/) 加载运行。
与早期的 mkxp-web（mruby，只支持 RGSS1）不同，VX 的 `Window#openness`、
`WindowVX`、`TilemapVX` 等 API 都是原生支持的，无需改写游戏脚本。

## 处理步骤
1. 解包 `Game.rgss2a`（`unpack.rb`），得到原始 `Data/`、`Graphics/`、`Audio/`、`Fonts/`
2. 脚本改动（基于原始 `Scripts.rvdata.bak`，见 `patch_scripts.rb` 的历史逻辑）
   - `Screen` / `Save` / `steam`：禁用（浏览器构建不支持 Win32API）
   - `Scene_Title`：移除语言切换与 Steam 菜单入口
   - 继续游戏检查改为 `FileTest.exist?("SaveN.rvdata")`
3. 资源精简
   - 仅保留简体中文数据库（`Data/` 根目录），移除 `Data2`–`Data11` 语言包
   - BGM 的 WAV 全部转成 OGG（77MB → 8.6MB，mkxp-z 按同名不同扩展名检索）
4. 字体
   - 原 `SourceHanSansK-Normal.ttf` 是 CFF/OTF 轮廓，在当前 wasm 的 FreeType 构建中
     无法打开（`failed to load font`），会黑屏
   - 换成 TrueType 的文泉驿正黑，并把 family name 改为 `Source Han Sans K Normal`，
     与游戏 `Font.default_name` 匹配
5. 打包
   - 目录根放 `Game.ini`，用 `zip -0 -r` 打包为 `changed.mkxpz`（store，约 39MB）
   - 加上 mkxp-z 核心 wasm（约 43MB），首次进入共需下载约 82MB，之后走 IndexedDB 缓存
6. 前端
   - 基于 white-axe 的 [mkxp-z-libretro-emscripten](https://github.com/white-axe/mkxp-z-libretro-emscripten)
     的 Nostalgist.js 模板构建
   - 因多线程 wasm 需要 `SharedArrayBuffer`，页面通过 `coi-serviceworker` 开启
     跨源隔离，必须作为**顶层页面**打开（不能放进 iframe）
7. 部署
   - `public/games/changed/`（index + core wasm + changed.mkxpz）
   - 门户 `public/games/index.html` 增加入口，点击后新标签页打开

## 已验证
- [x] 标题画面 / 中文字体
- [x] 新游戏 → 开场演出 → 地图与角色移动
- [x] 无 Ruby 异常（控制台无 `mkxp-z exception`）
- [x] 资源加载无 10 秒重试卡顿（整包下载 + 进度条）
