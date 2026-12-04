export async function invoke(command, payload = {}) {
  if (!window.__TAURI__?.core?.invoke) {
    throw new Error('Tauri core API is unavailable')
  }
  return window.__TAURI__.core.invoke(command, payload)
}
