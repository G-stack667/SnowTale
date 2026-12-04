export async function listen(event, handler) {
  if (!window.__TAURI__?.event?.listen) {
    throw new Error('Tauri event listen API is unavailable')
  }
  return window.__TAURI__.event.listen(event, handler)
}

export async function emit(event, payload) {
  if (!window.__TAURI__?.event?.emit) {
    throw new Error('Tauri event emit API is unavailable')
  }
  return window.__TAURI__.event.emit(event, payload)
}
