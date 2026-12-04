#!/usr/bin/env node
const { execFileSync, spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { version: localVersion } = require("../package.json");

const pkgRoot = path.join(__dirname, "..");
const sourcesDir = path.join(pkgRoot, "Sources");
const cacheDir = path.join(os.homedir(), "Library", "Caches", "winter-is-coming");
const binary = path.join(cacheDir, "WinterIsComing");

function getSources() {
  return fs
    .readdirSync(sourcesDir)
    .filter((f) => f.endsWith(".swift"))
    .sort()
    .map((f) => path.join(sourcesDir, f));
}

function fail(msg) {
  console.error(msg);
  process.exit(1);
}

function isStale() {
  if (!fs.existsSync(binary)) return true;
  const binMtime = fs.statSync(binary).mtimeMs;
  return getSources().some((f) => fs.statSync(f).mtimeMs > binMtime);
}

// 汉化版的更新检查已移除（原实现会提示安装 npm 上的英文包），此函数保留导出以便兼容旧脚本。
function isNewerVersion(remote, local) {
  const next = remote.split(".").map(Number);
  const current = local.split(".").map(Number);
  if (next.some(Number.isNaN) || current.some(Number.isNaN)) return false;
  for (let i = 0; i < Math.max(next.length, current.length); i++) {
    const a = next[i] || 0;
    const b = current[i] || 0;
    if (a !== b) return a > b;
  }
  return false;
}

function build() {
  try {
    execFileSync("xcode-select", ["-p"], { stdio: "ignore" });
  } catch {
    fail(
      "未找到 Swift 编译器，请先安装 Xcode 命令行工具：\n\n  xcode-select --install\n"
    );
  }
  fs.mkdirSync(cacheDir, { recursive: true });
  const targetArch = os.arch() === "arm64" ? "arm64" : "x86_64";
  console.log("❄︎  正在编译 SnowTale（仅首次运行需要）……");
  execFileSync("swiftc", ["-O", "-target", `${targetArch}-apple-macos13.0`, "-Xlinker", "-dead_strip", ...getSources(), "-o", binary], { stdio: "inherit" });
}

function start() {
  if (isStale()) build();
  const child = spawn(binary, [], { detached: true, stdio: "ignore" });
  child.unref();
  console.log("❄︎  开始下雪。菜单栏里会出现 ❄︎ 图标。");
  console.log("   左键点 ❄︎ 暂停／继续下雪，右键点它打开菜单。");
  console.log("   雪会堆在窗口顶部、程序坞和屏幕底部。");
  console.log("   地面堆满后，小扫雪人会走过来清扫，一直循环下去。");
  console.log("   随时停止：  winter-is-coming stop");
}

function makeApp() {
  try {
    execFileSync("xcode-select", ["-p"], { stdio: "ignore" });
  } catch {
    fail(
      "未找到 Swift 编译器，请先安装 Xcode 命令行工具：\n\n  xcode-select --install\n"
    );
  }
  execFileSync("zsh", [path.join(pkgRoot, "make-app.sh")], { stdio: "inherit" });
}

function stop() {
  try {
    execFileSync("pkill", ["-x", "WinterIsComing"], { stdio: "ignore" });
    console.log("❄︎  雪停了，春天来了。");
  } catch {
    console.log("❄︎  当前没有在下雪。");
  }
}

if (require.main === module) {
  if (process.platform !== "darwin") fail("winter-is-coming 只能在 macOS 上运行。");

  const cmd = process.argv[2] || "start";
  if (cmd === "start") start();
  else if (cmd === "stop") stop();
  else if (cmd === "app") makeApp();
  else if (cmd === "rebuild") {
    if (fs.existsSync(binary)) fs.rmSync(binary);
    build();
    console.log("❄︎  已重新编译，运行 `winter-is-coming` 即可开始下雪。");
  } else fail(`未知命令：${cmd}\n用法：winter-is-coming [start|stop|app|rebuild]`);
}

module.exports = { isNewerVersion };
