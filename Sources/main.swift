import Cocoa

// Single-instance guard: launching the app again (e.g. double-clicking WinterIsComing.app
// while it already snows) must not spawn a second overlay
let lockFD = open("/tmp/winter-is-coming.\(getuid()).lock", O_CREAT | O_RDWR, 0o644)
if lockFD >= 0 && flock(lockFD, LOCK_EX | LOCK_NB) != 0 {
    print("❄︎ 冬雪已经在飘了 — 请查看菜单栏的 ❄︎ 图标。")
    exit(0)
}

MainActor.assumeIsolated {
    let app = NSApplication.shared
    let delegate = AppDelegate()
    app.delegate = delegate
    app.setActivationPolicy(.accessory)   // no Dock icon
    app.run()
}
