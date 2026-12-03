# Changed — RPG Maker VX → WebAssembly 移植记录

## 引擎判定
- `Game/Game.ini`: `Library=RGSS202E.dll` → RPG Maker **VX** (RGSS2)
- `Game/Game.rgss2a`: 标准 **RGSSAD v1** 归档（magic `RGSSAD\0\1`，key `0xDEADCAFE`）
- `Game.exe` 是标准 VX Player stub，`XDGame.dll` 只是 Steam 模拟器，不影响数据

## 方案
用 [pulsejet/mkxp-web](https://github.com/pulsejet/mkxp-web)：将 mkxp（开源 RGSS 运行时）用 Emscripten 编译为 wasm，直接运行原始 RGSS2 脚本与数据，不做模拟/重写。

## 步骤
1. 解包归档
   ```sh
   gem install gnosis
   ruby unpack.rb Game.rgss2a out/
   ```
2. 跳过 Win32API 脚本（mkxp 不提供 Win32API）
   - `Screen.rb` = Fullscreen++ v2.2，纯 Win32 窗口操作 → 整段跳过
   - `Save.rb` = 用 RtlMoveMemory 序列化 Bitmap → 整段跳过（VX 存档默认不含 Bitmap）
   ```sh
   ruby patch_scripts.rb out/Data/Scripts.rvdata
   ```
3. 构建 mkxp wasm（在 mkxp-web 目录）
   ```sh
   sudo apt install mm-common libtool autoconf automake
   bash build.sh
   ```
4. 生成资源映射（mkxp-web 的异步文件系统按需 fetch）
   ```sh
   cd build/gameasync
   cp ../../extra/make_mapping.sh .
   bash make_mapping.sh   # 生成 mapping.js / bitmap-map.js
   ```
5. 部署 `build/`（index.html + mkxp.wasm + mkxp.js + gameasync/）

## 待办
- [x] 解包 1415 个文件（80MB）
- [x] 打补丁跳过 Win32API 脚本
- [ ] mkxp wasm 构建
- [ ] 浏览器内验证
- [ ] 部署到 opao.today/games
