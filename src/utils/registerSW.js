/**
 * 本番環境で Service Worker を登録するヘルパー
 * 開発サーバー（npm run dev）中はキャッシュで変更が反映されにくくなるのを防ぐため登録をスキップします。
 */
export function registerServiceWorker() {
  if (!import.meta.env.PROD) return;
  if (!('serviceWorker' in navigator)) return;

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // プライベートモード等で登録できない環境でもアプリ自体は通常どおり動作させる
    });
  });
}
