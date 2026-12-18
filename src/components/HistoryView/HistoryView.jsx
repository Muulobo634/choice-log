import { useMemo, useRef, useState } from 'react';
import {
  CATEGORIES,
  CATEGORY_MAP,
  SATISFACTION_LEVELS,
} from '../../constants/choices';
import './HistoryView.css';

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

function formatDateHeading(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d);
  const weekday = WEEKDAYS[dateObj.getDay()] || '';
  return `${y}年${m}月${d}日（${weekday}）`;
}

function formatTime(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return `${String(date.getHours()).padStart(2, '0')}:${String(
    date.getMinutes()
  ).padStart(2, '0')}`;
}

function getSatisfactionLabel(value) {
  const found = SATISFACTION_LEVELS.find((item) => item.value === value);
  return found ? found.label : '';
}

export default function HistoryView({
  todayDate,
  entries,
  dailyReviews,
  weeklyReviews,
  onDeleteEntry,
  onOpenRecordSheet,
  onExportBackup,
  onImportBackup,
}) {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [backupNotice, setBackupNotice] = useState(null);
  const fileInputRef = useRef(null);

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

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
    }
  };

  const weeklyStarIds = useMemo(() => {
    const ids = new Set();
    Object.values(weeklyReviews || {}).forEach((item) => {
      if (item?.memorableEntryId) ids.add(item.memorableEntryId);
    });
    return ids;
  }, [weeklyReviews]);

  const totalDaysCount = useMemo(() => {
    return new Set(entries.map((entry) => entry.date)).size;
  }, [entries]);

  const filteredEntries = useMemo(() => {
    if (selectedCategory === 'all') return entries;
    return entries.filter((entry) => entry.category === selectedCategory);
  }, [entries, selectedCategory]);

  // 日付ごとに新しい順でグループ化
  const groupedByDate = useMemo(() => {
    const map = new Map();
    for (const entry of filteredEntries) {
      if (!map.has(entry.date)) {
        map.set(entry.date, []);
      }
      map.get(entry.date).push(entry);
    }
    return Array.from(map.entries()).sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [filteredEntries]);

  return (
    <section
      className="history-view"
      id="history-screen"
      aria-label="記録履歴画面"
    >
      <header className="history-header">
        <div className="history-header__top">
          <div>
            <p className="history-header__eyebrow">これまでの足あと</p>
            <h1 className="history-header__title">記録履歴</h1>
          </div>
          <div className="history-header__stats">
            <span className="history-header__stat-pill">
              ✦ {entries.length}件
            </span>
            <span className="history-header__stat-pill">
              {totalDaysCount}日分
            </span>
          </div>
        </div>

        {/* カテゴリー絞り込みフィルター */}
        <div
          className="history-filters"
          role="group"
          aria-label="カテゴリーで絞り込む"
        >
          <button
            type="button"
            id="history-filter-all"
            className={
              selectedCategory === 'all'
                ? 'history-filter-chip history-filter-chip--active'
                : 'history-filter-chip'
            }
            onClick={() => setSelectedCategory('all')}
            aria-pressed={selectedCategory === 'all'}
          >
            すべて
          </button>
          {CATEGORIES.map((cat) => {
            const isActive = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                id={`history-filter-${cat.id}`}
                type="button"
                className={
                  isActive
                    ? 'history-filter-chip history-filter-chip--active'
                    : 'history-filter-chip'
                }
                onClick={() => setSelectedCategory(cat.id)}
                aria-pressed={isActive}
              >
                <span
                  className="history-filter-chip__dot"
                  style={{ backgroundColor: cat.color }}
                  aria-hidden="true"
                />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {entries.length === 0 ? (
        <div className="history-empty-card" id="history-empty-state">
          <p className="history-empty-card__title">まだ記録がありません</p>
          <p className="history-empty-card__body">
            星に残した選択は、ここに日付ごとの静かな足あととして積み上がっていきます。
          </p>
          <button
            type="button"
            id="history-empty-record-btn"
            className="discovery-card__action"
            onClick={onOpenRecordSheet}
          >
            ✦ 最初の星を残してみる
          </button>
        </div>
      ) : groupedByDate.length === 0 ? (
        <div className="history-empty-card" id="history-filter-empty">
          <p className="history-empty-card__title">
            「{CATEGORY_MAP[selectedCategory]?.label}」の記録はまだありません
          </p>
          <p className="history-empty-card__body">
            他のカテゴリーを選ぶか、「すべて」に戻してこれまでの記録を眺めてみてください。
          </p>
        </div>
      ) : (
        <div className="history-groups" id="history-groups-list">
          {groupedByDate.map(([dateStr, dayEntries]) => {
            const isToday = dateStr === todayDate;
            const dailyMemorableId =
              dailyReviews?.[dateStr]?.memorableEntryId || null;

            return (
              <div
                key={dateStr}
                className="history-day-group"
                id={`history-day-${dateStr}`}
              >
                <div className="history-day-group__head">
                  <h2 className="history-day-group__date">
                    {formatDateHeading(dateStr)}
                  </h2>
                  {isToday && (
                    <span className="history-day-group__today">今日</span>
                  )}
                  <span className="history-day-group__count">
                    {dayEntries.length}件
                  </span>
                </div>

                <ul className="history-day-group__list">
                  {dayEntries.map((entry) => {
                    const cat =
                      CATEGORY_MAP[entry.category] || CATEGORY_MAP.learn;
                    const reasonCombined = [entry.reasonPreset, entry.reasonText]
                      .filter(Boolean)
                      .join(' / ');
                    const isDailyMemorable = dailyMemorableId === entry.id;
                    const isWeeklyStar = weeklyStarIds.has(entry.id);
                    const isConfirming = confirmDeleteId === entry.id;

                    return (
                      <li
                        key={entry.id}
                        className="history-card"
                        id={`history-card-${entry.id}`}
                      >
                        <div className="history-card__top">
                          <span
                            className="choice-card__badge"
                            style={{
                              backgroundColor: cat.softBg,
                              color: cat.color,
                            }}
                          >
                            <span
                              className="choice-card__badge-dot"
                              style={{ backgroundColor: cat.color }}
                              aria-hidden="true"
                            />
                            {cat.label}
                          </span>
                          <span className="choice-card__time">
                            {formatTime(entry.createdAt)}
                          </span>

                          {!isConfirming ? (
                            <button
                              type="button"
                              id={`history-delete-ask-${entry.id}`}
                              className="choice-card__delete-btn"
                              onClick={() => setConfirmDeleteId(entry.id)}
                              aria-label={`「${entry.content}」の記録を取り消す`}
                            >
                              取り消す
                            </button>
                          ) : (
                            <div className="choice-card__confirm-group">
                              <button
                                type="button"
                                id={`history-delete-yes-${entry.id}`}
                                className="choice-card__confirm-yes"
                                onClick={() => {
                                  onDeleteEntry(entry.id);
                                  setConfirmDeleteId(null);
                                }}
                              >
                                削除する
                              </button>
                              <button
                                type="button"
                                className="choice-card__confirm-no"
                                onClick={() => setConfirmDeleteId(null)}
                              >
                                戻る
                              </button>
                            </div>
                          )}
                        </div>

                        {(isDailyMemorable || isWeeklyStar) && (
                          <div className="history-card__highlights">
                            {isDailyMemorable && (
                              <span className="history-card__highlight-tag">
                                ✦ この日の印象的な選択
                              </span>
                            )}
                            {isWeeklyStar && (
                              <span className="history-card__highlight-tag">
                                ✦ 今週の星
                              </span>
                            )}
                          </div>
                        )}

                        <p className="history-card__content">{entry.content}</p>

                        {(reasonCombined ||
                          entry.reflectedReason ||
                          entry.satisfaction ||
                          entry.memo) && (
                          <div className="history-card__extras">
                            {reasonCombined && (
                              <p className="history-card__line">
                                <span className="choice-card__extra-label">
                                  記録時の理由：
                                </span>
                                <span>{reasonCombined}</span>
                              </p>
                            )}
                            {entry.reflectedReason && (
                              <p className="history-card__reflection">
                                ✦ 振り返りの気づき：{entry.reflectedReason}
                              </p>
                            )}
                            {entry.satisfaction && (
                              <div className="choice-card__satisfaction">
                                <span className="choice-card__extra-label">
                                  満足度：
                                </span>
                                <span
                                  className="choice-card__stars"
                                  aria-hidden="true"
                                >
                                  {[1, 2, 3, 4, 5].map((num) => (
                                    <span
                                      key={num}
                                      className={
                                        num <= entry.satisfaction
                                          ? 'choice-card__star choice-card__star--filled'
                                          : 'choice-card__star'
                                      }
                                    >
                                      ✦
                                    </span>
                                  ))}
                                </span>
                                <span className="choice-card__satisfaction-text">
                                  {getSatisfactionLabel(entry.satisfaction)}
                                </span>
                              </div>
                            )}
                            {entry.memo && (
                              <p className="choice-card__memo">{entry.memo}</p>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      )}

      {/* データ消失リスクに備えるバックアップ・復元カード */}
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
            onClick={() => fileInputRef.current?.click()}
          >
            ↑ ファイルから復元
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
    </section>
  );
}
