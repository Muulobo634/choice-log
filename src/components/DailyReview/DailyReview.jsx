import { useMemo, useState } from 'react';
import { getCategoryInfo, REASON_PRESETS } from '../../constants/choices';
import {
  formatDateHeading,
  formatEntryTimeLabel,
  formatJapaneseDate,
} from '../../utils/dateFormat';
import {
  generateDailyReview,
  getAvailableDailyDates,
} from '../../utils/reviewGenerator';
import { getYesterdayDateString } from '../../utils/storage';
import WeeklyReview from '../WeeklyReview/WeeklyReview';
import './DailyReview.css';

export default function DailyReview({
  todayDate,
  initialDate,
  entries,
  dailyReviews,
  weeklyReviews,
  onSelectMemorable,
  onSelectWeeklyMemorable,
  onUpdateReflectedReason,
  onOpenRecordSheet,
}) {
  const [subTab, setSubTab] = useState('daily');
  const [selectedDate, setSelectedDate] = useState(
    () => initialDate || todayDate
  );
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [editingReasonId, setEditingReasonId] = useState(null);
  const [draftReason, setDraftReason] = useState('');

  const todayYear = todayDate.slice(0, 4);

  const yesterdayDate = useMemo(
    () => getYesterdayDateString(todayDate),
    [todayDate]
  );

  const availableDates = useMemo(
    () => getAvailableDailyDates(entries, todayDate),
    [entries, todayDate]
  );

  const countsByDate = useMemo(() => {
    const map = {};
    for (const entry of entries) {
      map[entry.date] = (map[entry.date] || 0) + 1;
    }
    return map;
  }, [entries]);

  const pickerDatesDesc = useMemo(
    () => [...availableDates].reverse(),
    [availableDates]
  );

  const resolvedDate = availableDates.includes(selectedDate)
    ? selectedDate
    : todayDate;
  const currentDateIdx = availableDates.indexOf(resolvedDate);
  const canGoPrev = currentDateIdx > 0;
  const canGoNext =
    currentDateIdx >= 0 && currentDateIdx < availableDates.length - 1;

  const isToday = resolvedDate === todayDate;
  const isYesterday = resolvedDate === yesterdayDate;

  const targetEntries = useMemo(
    () => entries.filter((entry) => entry.date === resolvedDate),
    [entries, resolvedDate]
  );

  const memorableEntryId = dailyReviews?.[resolvedDate]?.memorableEntryId || null;

  const review = useMemo(
    () => generateDailyReview(targetEntries, { isToday }),
    [targetEntries, isToday]
  );

  const selectDateAndReset = (nextDate) => {
    setSelectedDate(nextDate);
    setIsDatePickerOpen(false);
    setEditingReasonId(null);
    setDraftReason('');
  };

  const handleStepDate = (delta) => {
    const nextIdx = currentDateIdx + delta;
    if (nextIdx < 0 || nextIdx >= availableDates.length) return;
    selectDateAndReset(availableDates[nextIdx]);
  };

  const formatPickerDateLabel = (dateStr) => {
    return dateStr.slice(0, 4) === todayYear
      ? formatJapaneseDate(dateStr)
      : formatDateHeading(dateStr);
  };

  const startEditReflection = (entry) => {
    if (editingReasonId === entry.id) {
      setEditingReasonId(null);
      setDraftReason('');
      return;
    }
    setEditingReasonId(entry.id);
    setDraftReason(entry.reflectedReason || '');
  };

  const handleSaveReflection = (event, entryId) => {
    event.preventDefault();
    const trimmed = draftReason.trim();
    if (!trimmed) return;
    onUpdateReflectedReason(entryId, trimmed);
    setEditingReasonId(null);
    setDraftReason('');
  };

  return (
    <section
      className="daily-review"
      id="daily-review-screen"
      aria-label="振り返り画面"
    >
      <header className="review-header">
        <p className="review-header__date">{formatJapaneseDate(todayDate)}</p>
        <h1 className="review-header__title">振り返り</h1>

        <div
          className="review-subtabs"
          role="tablist"
          aria-label="振り返り期間の切り替え"
        >
          <button
            type="button"
            id="subtab-daily"
            role="tab"
            aria-selected={subTab === 'daily'}
            className={
              subTab === 'daily'
                ? 'review-subtabs__btn review-subtabs__btn--active'
                : 'review-subtabs__btn'
            }
            onClick={() => setSubTab('daily')}
          >
            デイリー
          </button>
          <button
            type="button"
            id="subtab-weekly"
            role="tab"
            aria-selected={subTab === 'weekly'}
            className={
              subTab === 'weekly'
                ? 'review-subtabs__btn review-subtabs__btn--active'
                : 'review-subtabs__btn'
            }
            onClick={() => {
              setIsDatePickerOpen(false);
              setSubTab('weekly');
            }}
          >
            ウィークリー
          </button>
        </div>
      </header>

      {subTab === 'weekly' ? (
        <WeeklyReview
          todayDate={todayDate}
          entries={entries}
          dailyReviews={dailyReviews}
          weeklyReviews={weeklyReviews}
          onSelectWeeklyMemorable={onSelectWeeklyMemorable}
          onOpenRecordSheet={onOpenRecordSheet}
        />
      ) : (
        <div className="daily-review__body">
          {/* 日付ナビゲーター（1日ずつ遡る ‹/› ＋ 中央タップで一覧から直接ジャンプ） */}
          <div
            className="period-navigator"
            id="daily-period-navigator"
            aria-label="振り返る日付の切り替え"
          >
            <button
              type="button"
              id="daily-prev-btn"
              className="period-navigator__arrow"
              disabled={!canGoPrev}
              onClick={() => handleStepDate(-1)}
              aria-label="前の記録日へ"
            >
              ‹
            </button>

            <div className="period-navigator__center">
              <button
                type="button"
                id="daily-picker-toggle"
                className="period-navigator__picker-trigger"
                onClick={() => setIsDatePickerOpen((prev) => !prev)}
                aria-expanded={isDatePickerOpen}
                aria-controls="daily-date-picker-list"
              >
                <span
                  className="period-navigator__label"
                  id="daily-selected-label"
                >
                  {formatPickerDateLabel(resolvedDate)}
                </span>
                {isToday && <span className="period-navigator__tag">今日</span>}
                {isYesterday && (
                  <span className="period-navigator__tag period-navigator__tag--sub">
                    昨日
                  </span>
                )}
                <span
                  className={
                    isDatePickerOpen
                      ? 'period-navigator__caret period-navigator__caret--open'
                      : 'period-navigator__caret'
                  }
                  aria-hidden="true"
                >
                  ▾
                </span>
              </button>
              {!isToday && (
                <button
                  type="button"
                  id="daily-jump-today-btn"
                  className="period-navigator__reset"
                  onClick={() => selectDateAndReset(todayDate)}
                >
                  今日へ
                </button>
              )}
            </div>

            <button
              type="button"
              id="daily-next-btn"
              className="period-navigator__arrow"
              disabled={!canGoNext}
              onClick={() => handleStepDate(1)}
              aria-label="次の記録日へ"
            >
              ›
            </button>
          </div>

          {/* 日付一覧ジャンプピッカー */}
          {isDatePickerOpen && (
            <div className="period-picker" id="daily-date-picker-list">
              <div className="period-picker__head">
                <span>見たい日を選ぶ（全 {pickerDatesDesc.length}日）</span>
                <button
                  type="button"
                  onClick={() => setIsDatePickerOpen(false)}
                  aria-label="日付一覧を閉じる"
                >
                  閉じる
                </button>
              </div>
              <ul className="period-picker__list" role="listbox" aria-label="記録日の一覧">
                {pickerDatesDesc.map((dateStr) => {
                  const count = countsByDate[dateStr] || 0;
                  const isActive = dateStr === resolvedDate;
                  return (
                    <li key={dateStr}>
                      <button
                        type="button"
                        id={`daily-pick-${dateStr}`}
                        role="option"
                        aria-selected={isActive}
                        className={
                          isActive
                            ? 'period-picker__option period-picker__option--active'
                            : 'period-picker__option'
                        }
                        onClick={() => selectDateAndReset(dateStr)}
                      >
                        <span className="period-picker__label">
                          {formatPickerDateLabel(dateStr)}
                        </span>
                        {dateStr === todayDate && (
                          <span className="period-navigator__tag">今日</span>
                        )}
                        {dateStr === yesterdayDate && (
                          <span className="period-navigator__tag period-navigator__tag--sub">
                            昨日
                          </span>
                        )}
                        <span
                          className={
                            count > 0
                              ? 'period-picker__count period-picker__count--lit'
                              : 'period-picker__count'
                          }
                        >
                          {count > 0 ? `✦ ${count}件` : '0件'}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* ① 小さな発見（ルールベース自動生成・読むだけ） */}
          <article
            className="discovery-card"
            id="daily-discovery-card"
            aria-labelledby="discovery-heading"
          >
            <div className="discovery-card__eyebrow">
              <span className="discovery-card__star" aria-hidden="true">
                ✦
              </span>
              <h2 id="discovery-heading">
                {isToday ? '今日の小さな発見' : 'この日の小さな発見'}
              </h2>
            </div>

            <p className="discovery-card__headline" id="daily-discovery-headline">
              {review.headline}
            </p>
            <p className="discovery-card__detail" id="daily-discovery-detail">
              {review.detail}
            </p>
            {review.reasonNote && (
              <p className="discovery-card__reason-note">{review.reasonNote}</p>
            )}

            {review.totalCount === 0 && (isToday || isYesterday) && (
              <button
                type="button"
                id="review-empty-record-btn"
                className="discovery-card__action"
                onClick={onOpenRecordSheet}
              >
                {isToday
                  ? '✦ 今日の選択をひとつ星に残す'
                  : '✦ 選択をひとつ星に残す'}
              </button>
            )}
          </article>

          {/* ② カテゴリー別の記録件数 */}
          <article
            className="review-section-card"
            id="daily-category-summary"
            aria-labelledby="category-summary-heading"
          >
            <div className="review-section-card__head">
              <h2
                className="review-section-card__title"
                id="category-summary-heading"
              >
                カテゴリー別の記録
              </h2>
              <span className="review-section-card__meta">
                合計 {review.totalCount}件
              </span>
            </div>

            <div className="category-breakdown">
              {review.categorySummary.map((cat) => {
                const ratio =
                  review.totalCount > 0
                    ? Math.round((cat.count / review.totalCount) * 100)
                    : 0;
                return (
                  <div key={cat.id} className="category-breakdown__row">
                    <div className="category-breakdown__label-group">
                      <span
                        className="category-breakdown__dot"
                        style={{ backgroundColor: cat.color }}
                        aria-hidden="true"
                      />
                      <span className="category-breakdown__name">
                        {cat.label}
                      </span>
                    </div>
                    <div className="category-breakdown__bar-track">
                      <div
                        className="category-breakdown__bar-fill"
                        style={{
                          width: `${ratio}%`,
                          backgroundColor: cat.color,
                        }}
                      />
                    </div>
                    <span className="category-breakdown__count">
                      {cat.count}件
                    </span>
                  </div>
                );
              })}
            </div>
          </article>

          {/* ③ 1タップ振り返り質問（任意） */}
          {targetEntries.length > 0 && (
            <article
              className="review-section-card"
              id="daily-question-card"
              aria-labelledby="daily-question-heading"
            >
              <div className="review-section-card__head">
                <h2
                  className="review-section-card__title"
                  id="daily-question-heading"
                >
                  {isToday ? '今日のひとこと振り返り' : 'この日のひとこと振り返り'}
                </h2>
                <span className="review-section-card__opt">任意</span>
              </div>

              <p className="daily-question__prompt">
                {isToday
                  ? '今日、最も印象に残った選択はどれですか？'
                  : 'この日、最も印象に残った選択はどれですか？'}
              </p>
              <p className="daily-question__hint">
                記録から1つタップするだけで残せます（選ばなくても大丈夫です）
              </p>

              <div
                className="memorable-options"
                role="group"
                aria-label="最も印象に残った選択"
              >
                {targetEntries.map((entry) => {
                  const cat = getCategoryInfo(entry.category);
                  const isPicked = memorableEntryId === entry.id;
                  return (
                    <button
                      key={entry.id}
                      id={`memorable-option-${entry.id}`}
                      type="button"
                      className={
                        isPicked
                          ? 'memorable-option memorable-option--picked'
                          : 'memorable-option'
                      }
                      onClick={() =>
                        onSelectMemorable(
                          resolvedDate,
                          isPicked ? null : entry.id
                        )
                      }
                      aria-pressed={isPicked}
                    >
                      <span
                        className="memorable-option__dot"
                        style={{ backgroundColor: cat.color }}
                        aria-hidden="true"
                      />
                      <span className="memorable-option__text">
                        {entry.content}
                      </span>
                      {isPicked && (
                        <span className="memorable-option__badge">
                          ✦ 印象的
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </article>
          )}

          {/* ④ 記録した活動一覧 ＆ 理由の再評価（任意） */}
          {targetEntries.length > 0 && (
            <article
              className="review-section-card"
              id="daily-entries-reflection"
              aria-labelledby="daily-entries-heading"
            >
              <div className="review-section-card__head">
                <h2
                  className="review-section-card__title"
                  id="daily-entries-heading"
                >
                  {isToday
                    ? '今日の活動と理由のふりかえり'
                    : 'この日の活動と理由のふりかえり'}
                </h2>
                <span className="review-section-card__opt">任意</span>
              </div>

              <ul className="reflection-list">
                {targetEntries.map((entry) => {
                  const cat = getCategoryInfo(entry.category);
                  const originalReason = [entry.reasonPreset, entry.reasonText]
                    .filter(Boolean)
                    .join(' / ');
                  const isEditing = editingReasonId === entry.id;
                  const isMemorable = memorableEntryId === entry.id;
                  const canSaveDraft = draftReason.trim().length > 0;

                  return (
                    <li
                      key={entry.id}
                      className="reflection-item"
                      id={`reflection-item-${entry.id}`}
                    >
                      <div className="reflection-item__top">
                        <span
                          className="reflection-item__badge"
                          style={{
                            backgroundColor: cat.softBg,
                            color: cat.color,
                          }}
                        >
                          {cat.label}
                        </span>
                        <span className="reflection-item__time">
                          {formatEntryTimeLabel(entry)}
                        </span>
                        {isMemorable && (
                          <span className="reflection-item__memorable-tag">
                            {isToday
                              ? '✦ 今日の印象的な選択'
                              : '✦ この日の印象的な選択'}
                          </span>
                        )}
                      </div>

                      <p className="reflection-item__content">{entry.content}</p>

                      {/* 記録時の理由（上書きせずそのまま残す） */}
                      {originalReason && (
                        <p className="reflection-item__reason-line">
                          <span className="reflection-item__reason-label">
                            記録時の理由：
                          </span>
                          <span>{originalReason}</span>
                        </p>
                      )}

                      {/* 振り返り時に気づいた理由（別枠で保存） */}
                      {entry.reflectedReason && !isEditing && (
                        <div
                          className="reflection-item__re-eval"
                          id={`reflected-reason-display-${entry.id}`}
                        >
                          <span className="reflection-item__re-eval-label">
                            ✦ 振り返りの気づき：
                          </span>
                          <span>{entry.reflectedReason}</span>
                        </div>
                      )}

                      <button
                        type="button"
                        id={`toggle-re-eval-${entry.id}`}
                        className="reflection-item__edit-trigger"
                        onClick={() => startEditReflection(entry)}
                      >
                        {isEditing
                          ? '閉じる'
                          : entry.reflectedReason
                            ? '振り返りの気づきを書き直す'
                            : '＋ 振り返って気づいた理由を残す（任意）'}
                      </button>

                      {isEditing && (
                        <form
                          className="reflection-editor"
                          id={`re-eval-editor-${entry.id}`}
                          onSubmit={(e) => handleSaveReflection(e, entry.id)}
                        >
                          <p className="reflection-editor__note">
                            元の理由は残したまま、あとから気づいた理由を別で保存できます。
                          </p>
                          <div className="reflection-editor__chips">
                            {REASON_PRESETS.filter((r) => r !== 'その他').map(
                              (preset) => (
                                <button
                                  key={preset}
                                  type="button"
                                  className={
                                    draftReason === preset
                                      ? 'reflection-chip reflection-chip--selected'
                                      : 'reflection-chip'
                                  }
                                  onClick={() => setDraftReason(preset)}
                                >
                                  {preset}
                                </button>
                              )
                            )}
                          </div>
                          <input
                            id={`re-eval-input-${entry.id}`}
                            type="text"
                            className="reflection-editor__input"
                            value={draftReason}
                            onChange={(e) => setDraftReason(e.target.value)}
                            placeholder="例：実は気分転換したかったのかもしれない"
                            maxLength={80}
                          />
                          <div className="reflection-editor__actions">
                            <button
                              type="submit"
                              id={`save-re-eval-${entry.id}`}
                              className="reflection-editor__save"
                              disabled={!canSaveDraft}
                            >
                              気づきを保存
                            </button>
                            {entry.reflectedReason && (
                              <button
                                type="button"
                                className="reflection-editor__clear"
                                onClick={() => {
                                  onUpdateReflectedReason(entry.id, null);
                                  setEditingReasonId(null);
                                  setDraftReason('');
                                }}
                              >
                                消去
                              </button>
                            )}
                          </div>
                        </form>
                      )}
                    </li>
                  );
                })}
              </ul>
            </article>
          )}
        </div>
      )}
    </section>
  );
}
