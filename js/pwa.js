/* 由 index.html 内联脚本自动切片生成；请勿手改头部，逻辑见原工程。 */

// PWA 离线缓存（仅 http/https 下注册；file:// 自动跳过）
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
