import { useRef, useState } from 'react';

// 誤って動画や巨大なファイルを選択した場合のメモリ圧迫を防ぐため、読み込み上限を5MBに設定
const MAX_BACKUP_FILE_BYTES = 5 * 1024 * 1024;

export default function BackupCard({ onExportBackup, onImportBackup }) {
  const [backupNotice, setBackupNotice] = useState(null);
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef(null);

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (file.size > MAX_BACKUP_FILE_BYTES) {
      setBackupNotice({
        type: 'error',
        text: 'ファイルサイズが大きすぎます（上限 5MB）。Choice Log のバックアップファイル（.json）をお選びください。',
      });
      return;
    }

    setIsImporting(true);
    try {
      const text = await file.text();
      const result = onImportBackup(text);
      setBackupNotice({
        type: result.ok ? 'success' : 'error',
        text: result.message,
      });
    } catch {
      setBackupNotice({
        type: 'error',
        text: 'ファイルの読み込みに失敗しました。もう一度お試しください。',
      });
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <article
      className="backup-card"
      id="backup-section-card"
      aria-labelledby="backup-card-heading"
    >
      <div className="backup-card__head">
        <h2 className="backup-card__title" id="backup-card-heading">
          データのバックアップと復元
        </h2>
        <span className="backup-card__tag">端末内処理</span>
      </div>

      <p className="backup-card__desc">
        ブラウザーの履歴削除や機種変更に備えて、すべての星と振り返りをファイルとして手元に保存・復元できます（復元時は今の記録を消さずに統合されます）。
      </p>

      <div className="backup-card__actions">
        <button
          type="button"
          id="backup-export-btn"
          className="backup-btn backup-btn--primary"
          onClick={() => {
            const result = onExportBackup();
            setBackupNotice({
              type: result.ok ? 'success' : 'error',
              text: result.message,
            });
          }}
        >
          ↓ バックアップ保存
        </button>

        <button
          type="button"
          id="backup-import-btn"
          className="backup-btn backup-btn--secondary"
          disabled={isImporting}
          onClick={() => fileInputRef.current?.click()}
        >
          {isImporting ? '読み込み中...' : '↑ ファイルから復元'}
        </button>

        <input
          ref={fileInputRef}
          id="backup-file-input"
          type="file"
          accept=".json,application/json"
          className="sr-only"
          onChange={handleFileChange}
        />
      </div>

      {backupNotice && (
        <p
          id="backup-status-notice"
          role="status"
          className={
            backupNotice.type === 'error'
              ? 'backup-card__notice backup-card__notice--error'
              : 'backup-card__notice backup-card__notice--success'
          }
        >
          {backupNotice.text}
        </p>
      )}

      <p className="backup-card__privacy">
        ※ 記録データは外部サーバーへ送信されず、お使いの端末内のみで安全に扱われます。
      </p>
    </article>
  );
}
