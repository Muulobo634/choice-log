import { useMemo, useState } from 'react';
import {
  CATEGORIES,
  CATEGORY_MAP,
  getCategoryInfo,
} from '../../constants/choices';
import {
  formatDateHeading,
  formatEntryTimeLabel,
  getSatisfactionLabel,
} from '../../utils/dateFormat';
import { getYesterdayDateString } from '../../utils/storage';
import BackupCard from './BackupCard';
import './HistoryView.css';

const UNKNOWN_FILTER_ID = '__other__';
const INITIAL_VISIBLE_DAYS = 14;
const LOAD_MORE_DAYS_STEP = 14;

export default function HistoryView({
  todayDate,
  entries,
  dailyReviews,
  weeklyReviews,
  onEditEntry,
  onDeleteEntry,
  onOpenDayReview,
  onOpenRecordSheet,
  onExportBackup,
  onImportBackup,
}) {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [visibleDaysLimit, setVisibleDaysLimit] = useState(INITIAL_VISIBLE_DAYS);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const yesterdayDate = useMemo(
    () => getYesterdayDateString(todayDate),
    [todayDate]
  );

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

  const hasUnknownCategory = useMemo(() => {
    return entries.some(
      (entry) =>
        !Object.prototype.hasOwnProperty.call(CATEGORY_MAP, entry.category)
    );
  }, [entries]);

  const filteredEntries = useMemo(() => {
    if (selectedCategory === 'all') return entries;
    if (selectedCategory === UNKNOWN_FILTER_ID) {
      return entries.filter(
        (entry) =>
          !Object.prototype.hasOwnProperty.call(CATEGORY_MAP, entry.category)
      );
    }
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
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredEntries]);

  const visibleGroups = groupedByDate.slice(0, visibleDaysLimit);
  const remainingDaysCount = Math.max(
    0,
    groupedByDate.length - visibleGroups.length
  );

  const handleSelectCategory = (nextCategory) => {
    setSelectedCategory(nextCategory);
    setVisibleDaysLimit(INITIAL_VISIBLE_DAYS);
  };

  const selectedCategoryLabel =
    selectedCategory === UNKNOWN_FILTER_ID
      ? 'その他'
      : getCategoryInfo(selectedCategory).label;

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
            onClick={() => handleSelectCategory('all')}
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
                onClick={() => handleSelectCategory(cat.id)}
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
          {hasUnknownCategory && (
            <button
              type="button"
              id="history-filter-other"
              className={
                selectedCategory === UNKNOWN_FILTER_ID
                  ? 'history-filter-chip history-filter-chip--active'
                  : 'history-filter-chip'
              }
              onClick={() => handleSelectCategory(UNKNOWN_FILTER_ID)}
              aria-pressed={selectedCategory === UNKNOWN_FILTER_ID}
            >
              <span
                className="history-filter-chip__dot"
                style={{ backgroundColor: '#B8C4D4' }}
                aria-hidden="true"
              />
              <span>その他</span>
            </button>
          )}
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
            「{selectedCategoryLabel}」の記録はまだありません
          </p>
          <p className="history-empty-card__body">
            他のカテゴリーを選ぶか、「すべて」に戻してこれまでの記録を眺めてみてください。
          </p>
          <button
            type="button"
            id="history-reset-filter-btn"
            className="discovery-card__action"
            onClick={() => handleSelectCategory('all')}
          >
            すべての記録を表示する
          </button>
        </div>
      ) : (
        <div className="history-groups" id="history-groups-list">
          {visibleGroups.map(([dateStr, dayEntries]) => {
            const isToday = dateStr === todayDate;
            const isYesterday = dateStr === yesterdayDate;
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
                  {!isToday && isYesterday && (
                    <span className="history-day-group__yesterday">昨日</span>
                  )}
                  <span className="history-day-group__count">
                    {dayEntries.length}件
                  </span>
                  {onOpenDayReview && (
                    <button
                      type="button"
                      id={`history-review-jump-${dateStr}`}
                      className="history-day-group__review-btn"
                      onClick={() => onOpenDayReview(dateStr)}
                      aria-label={`${formatDateHeading(dateStr)}の振り返りを見る`}
                    >
                      振り返り ›
                    </button>
                  )}
                </div>

                <ul className="history-day-group__list">
                  {dayEntries.map((entry) => {
                    const cat = getCategoryInfo(entry.category);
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
                            {formatEntryTimeLabel(entry)}
                          </span>

                          {!isConfirming ? (
                            <div className="choice-card__actions">
                              <button
                                type="button"
                                id={`history-edit-trigger-${entry.id}`}
                                className="choice-card__edit-btn"
                                onClick={() => onEditEntry(entry)}
                                aria-label={`「${entry.content}」の記録を編集する`}
                              >
                                編集
                              </button>
                              <button
                                type="button"
                                id={`history-delete-ask-${entry.id}`}
                                className="choice-card__delete-btn"
                                onClick={() => setConfirmDeleteId(entry.id)}
                                aria-label={`「${entry.content}」の記録を取り消す`}
                              >
                                取り消す
                              </button>
                            </div>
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

          {remainingDaysCount > 0 && (
            <button
              type="button"
              id="history-load-more-btn"
              className="history-load-more-btn"
              onClick={() =>
                setVisibleDaysLimit((prev) => prev + LOAD_MORE_DAYS_STEP)
              }
            >
              過去の記録をもっと見る（残り {remainingDaysCount}日分）
            </button>
          )}
        </div>
      )}

      <BackupCard
        onExportBackup={onExportBackup}
        onImportBackup={onImportBackup}
      />
    </section>
  );
}
