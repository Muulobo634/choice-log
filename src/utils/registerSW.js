/**
 * 本番環境で Service Worker を登録し、PWA 復帰時に静かに更新チェックを行うヘルパー
 * 開発サーバー（npm run dev）中はキャッシュで変更が反映されにくくなるのを防ぐため登録をスキップします。
 */
export function registerServiceWorker() {
  if (!import.meta.env.PROD) return;
  if (!('serviceWorker' in navigator)) return;

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((registration) => {
        // 長期起動している PWA が前面へ戻った際に新しいビルドの有無を確認する
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            registration.update().catch(() => {});
          }
        });
      })
      .catch(() => {
        // プライベートモード等で登録できない環境でもアプリ自体は通常どおり動作させる
      });
  });
}
