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
   - 门户只有一层：点游戏即在当前页面打开游戏本身，不再有单独的详情页/开始游戏页
   - 千恋直接打开它自己的 v10.html（自带详情、下载、设置、DLC/存档与清除缓存）
   - Changed 的 `embed.html` 自带：加载时的游戏简介与下载进度、右上角设置/缓存面板
     （音量、静音、触屏按键、缓存占用、清除缓存）
   - 引擎与游戏包通过 fetch 包装写入 Cache Storage（`opao-changed-v1`），
     面板可查看占用并清除；清除后下次进入强制重新下载
   - 多线程 wasm 需要 `SharedArrayBuffer`：点 Changed 时同一门户切到 `?coi=1`
     隔离模式（同一个 index.html、同一套 UI）；普通模式与千恋始终保持非隔离
   - 千恋不能放进隔离页面，否则它的 Cache Storage（2.36GB 资源缓存）与存档会变成一次性的
   - Service Worker 只对带 `coi=1` 的请求加隔离头，其余请求原样透传

## 已验证
- [x] 标题画面 / 中文字体
- [x] 开场演出 → 地图与角色移动
- [x] 无 Ruby 异常（控制台无 `mkxp-z exception`）
- [x] 点千恋直接进入游戏页面，无详情层；返回按钮回到游戏库
- [x] 普通门户 `crossOriginIsolated = false`，千恋 iframe 正常加载
- [x] Changed 在 `?coi=1` 模式 `crossOriginIsolated = true`，iframe 继承隔离并正常渲染
- [x] 首次进入自动下载并显示进度，完成后自动开始游戏
- [x] 缓存面板显示 79.7 MB，清除后缓存为空并重新下载
- [x] 音量设置实时作用于游戏音频（0.7 → 0.2）
- [x] 触摸手柄在画布之上可见可点（点 C 进入开场）
