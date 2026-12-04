# SnowTale Windows 版骨架

本目录是 SnowTale 的 Windows 桌面端移植骨架，基于 **Tauri 2 + WebView2**。原 macOS Swift 代码保留在仓库根目录 `Sources/`，未被改动。

## 当前已包含

- Windows 透明置顶无边框覆盖窗口；
- 系统托盘菜单：暂停/继续、退出；
- Canvas 基础飘雪；
- 雪花数量、大小、风向调节面板；
- NSIS / MSI 打包配置；
- 独立目录，避免影响原版 macOS 工程。

## 尚未迁移

- 雪球、雪人、桌面伙伴、铲雪车、雪橇、圣诞树、彩灯；
- 窗口顶部/Dock 式积雪与多窗口碰撞；
- 多显示器、全屏避让、开机自启、省电模式；
- 内置音乐播放器与本地音频导入。

## Windows 开发环境

1. 安装 [Rust](https://www.rust-lang.org/tools/install)；
2. 安装 Visual Studio Build Tools，勾选 C++ 桌面开发；
3. 安装 WebView2 Runtime（新版 Windows 通常已内置）；
4. 在本目录执行：

```powershell
npm install
npm run dev
```

## 打包 Windows 安装包

```powershell
npm run build
```

产物位于：

```text
src-tauri/target/release/bundle/
```

### GitHub Actions 自动发布

仓库根目录已提供 `.github/workflows/windows-release.yml`：

- 推送标签 `windows-v*` 时，在 `windows-latest` 上自动安装 Node 22、Rust stable 和 Tauri 构建依赖；
- 自动产出 NSIS `.exe` 与 MSI `.msi`；
- 标签触发时自动把安装包上传到对应 GitHub Release。

手动触发可在 GitHub 页面选择 **Actions → Build Windows Release → Run workflow**，用于验证构建；正式发布仍建议推送标签，例如：

```powershell
git tag windows-v0.1.0
git push origin windows-v0.1.0
```

## 目录说明

```text
desktop-windows/
├── package.json              # 前端/Tauri CLI 脚本
├── src-web/                  # Canvas 动画与设置面板
└── src-tauri/
    ├── Cargo.toml            # Rust 依赖
    ├── tauri.conf.json       # 窗口、托盘、打包配置
    └── src/
        ├── main.rs
        └── lib.rs            # 窗口与托盘逻辑
```

## 移植原则

先跑通 Windows 覆盖窗口、基础飘雪和安装包，再逐步复刻原版角色、物理与积雪效果；不直接编译原 Swift/AppKit/SpriteKit 代码。
