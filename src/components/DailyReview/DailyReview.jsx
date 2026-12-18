import { useState } from 'react';
import { CATEGORY_MAP, REASON_PRESETS } from '../../constants/choices';
import { generateDailyReview } from '../../utils/reviewGenerator';
import WeeklyReview from '../WeeklyReview/WeeklyReview';
import './DailyReview.css';

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

function formatJapaneseDate(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d);
  const weekday = WEEKDAYS[dateObj.getDay()] || '';
  return `${m}月${d}日（${weekday}）`;
}

function formatTime(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return `${String(date.getHours()).padStart(2, '0')}:${String(
    date.getMinutes()
  ).padStart(2, '0')}`;
}

export default function DailyReview({
  todayDate,
  entries,
  todayEntries,
  dailyReviews,
  weeklyReviews,
  memorableEntryId,
  onSelectMemorable,
  onSelectWeeklyMemorable,
  onUpdateReflectedReason,
  onOpenRecordSheet,
}) {
  const [subTab, setSubTab] = useState('daily');
  const [editingReasonId, setEditingReasonId] = useState(null);
  const [draftReason, setDraftReason] = useState('');

  const review = generateDailyReview(todayEntries);

  const startEditReflection = (entry) => {
    if (editingReasonId === entry.id) {
      setEditingReasonId(null);
      setDraftReason('');
      return;
    }
    setEditingReasonId(entry.id);
    setDraftReason(entry.reflectedReason || '');
  };

  const handleSaveReflection = (entryId) => {
    onUpdateReflectedReason(entryId, draftReason.trim() || null);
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
            onClick={() => setSubTab('weekly')}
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
          {/* ① 今日の小さな発見（ルールベース自動生成・読むだけ） */}
          <article
            className="discovery-card"
            id="daily-discovery-card"
            aria-labelledby="discovery-heading"
          >
            <div className="discovery-card__eyebrow">
              <span className="discovery-card__star" aria-hidden="true">
                ✦
              </span>
              <h2 id="discovery-heading">今日の小さな発見</h2>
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

            {review.totalCount === 0 && (
              <button
                type="button"
                id="review-empty-record-btn"
                className="discovery-card__action"
                onClick={onOpenRecordSheet}
              >
                ✦ 今日の選択をひとつ星に残す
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
          {todayEntries.length > 0 && (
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
                  今日のひとこと振り返り
                </h2>
                <span className="review-section-card__opt">任意</span>
              </div>

              <p className="daily-question__prompt">
                今日、最も印象に残った選択はどれですか？
              </p>
              <p className="daily-question__hint">
                記録から1つタップするだけで残せます（選ばなくても大丈夫です）
              </p>

              <div
                className="memorable-options"
                role="group"
                aria-label="今日最も印象に残った選択"
              >
                {todayEntries.map((entry) => {
                  const cat = CATEGORY_MAP[entry.category] || CATEGORY_MAP.learn;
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
                        onSelectMemorable(isPicked ? null : entry.id)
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

          {/* ④ 今日記録した活動一覧 ＆ 理由の再評価（任意） */}
          {todayEntries.length > 0 && (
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
                  今日の活動と理由のふりかえり
                </h2>
                <span className="review-section-card__opt">任意</span>
              </div>

              <ul className="reflection-list">
                {todayEntries.map((entry) => {
                  const cat = CATEGORY_MAP[entry.category] || CATEGORY_MAP.learn;
                  const originalReason = [entry.reasonPreset, entry.reasonText]
                    .filter(Boolean)
                    .join(' / ');
                  const isEditing = editingReasonId === entry.id;
                  const isMemorable = memorableEntryId === entry.id;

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
                          {formatTime(entry.createdAt)}
                        </span>
                        {isMemorable && (
                          <span className="reflection-item__memorable-tag">
                            ✦ 今日の印象的な選択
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
                        <div
                          className="reflection-editor"
                          id={`re-eval-editor-${entry.id}`}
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
                              type="button"
                              id={`save-re-eval-${entry.id}`}
                              className="reflection-editor__save"
                              onClick={() => handleSaveReflection(entry.id)}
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
                        </div>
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
