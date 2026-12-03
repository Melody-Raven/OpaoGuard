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
   - Changed 是独立页面：`public/games/changed/`（`/games/changed/`），
     不再作为 iframe 塞进门户，也没有 `?coi` 模式切换
   - 页面自带顶栏（← 游戏库 / Changed / 设置）、加载时的游戏简介与下载进度、
     下载完成后自动进入游戏
   - 右上角设置面板：缓存占用、清除缓存、音量、静音、触屏按键
   - 引擎与游戏包通过 fetch 包装写入 Cache Storage（`opao-changed-v1`），
     清除后下次进入强制重新下载
   - 跨源隔离由 `changed/coi-serviceworker.js` 负责，Scope 仅 `/games/changed/`；
     门户与千恋始终保持普通页面，千恋的 2.36GB 缓存/存档不受影响
   - 门户 `/games/` 只是游戏库：千恋在内容区打开它自己的 v10.html，
     Changed 直接跳转到 `/games/changed/`；门户不再注册任何全站隔离 SW

## 已验证
- [x] 标题画面 / 中文字体
- [x] 开场演出 → 地图与角色移动
- [x] 无 Ruby 异常（控制台无 `mkxp-z exception`）
- [x] `/games/changed/` 独立页面 `crossOriginIsolated = true`，游戏正常渲染
- [x] 首次进入自动下载，完成后进入游戏；页面顶栏与 "← 游戏库" 正常
- [x] 缓存面板显示 79.7 MB，清除后缓存为空并重新下载
- [x] 音量设置实时作用于游戏音频（0.7 → 0.2）
- [x] 触摸手柄在画布之上可见可点（点 C 进入开场）
- [x] 门户内不再有全站隔离/模式切换，千恋在侧栏保留的情况下直接打开
