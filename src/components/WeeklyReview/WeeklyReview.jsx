import { useMemo, useState } from 'react';
import { getCategoryInfo } from '../../constants/choices';
import { formatSlashDate } from '../../utils/dateFormat';
import {
  generateWeeklyReview,
  getAvailableWeekKeys,
  getWeekInfo,
} from '../../utils/reviewGenerator';
import { compareEntriesNewestFirst } from '../../utils/storage';
import './WeeklyReview.css';

function computeMiniStarCoords(id) {
  let hx = 2166136261;
  let hy = 16777619;
  for (let i = 0; i < id.length; i += 1) {
    const code = id.charCodeAt(i);
    hx = Math.imul(hx ^ code, 16777619);
    hy = Math.imul(hy ^ (code + i * 29), 2166136261);
  }
  const nx = (hx >>> 0) / 4294967295;
  const ny = (hy >>> 0) / 4294967295;
  return {
    x: 10 + nx * 80,
    y: 16 + ny * 68,
  };
}

export default function WeeklyReview({
  todayDate,
  entries,
  dailyReviews,
  weeklyReviews,
  onSelectWeeklyMemorable,
  onOpenRecordSheet,
}) {
  const todayYear = todayDate.slice(0, 4);

  const availableWeekKeys = useMemo(
    () => getAvailableWeekKeys(entries, todayDate),
    [entries, todayDate]
  );

  const currentWeekKey = availableWeekKeys[availableWeekKeys.length - 1];
  const prevWeekKey =
    availableWeekKeys.length >= 2
      ? availableWeekKeys[availableWeekKeys.length - 2]
      : null;

  const [selectedWeekKey, setSelectedWeekKey] = useState(currentWeekKey);
  const [isWeekPickerOpen, setIsWeekPickerOpen] = useState(false);

  const resolvedWeekKey = availableWeekKeys.includes(selectedWeekKey)
    ? selectedWeekKey
    : currentWeekKey;
  const currentIdx = availableWeekKeys.indexOf(resolvedWeekKey);
  const canGoPrev = currentIdx > 0;
  const canGoNext =
    currentIdx >= 0 && currentIdx < availableWeekKeys.length - 1;

  const isCurrentWeek = resolvedWeekKey === currentWeekKey;
  const isLastWeek = !isCurrentWeek && resolvedWeekKey === prevWeekKey;

  const pickerWeeksDesc = useMemo(() => {
    const countsByWeek = {};
    for (const entry of entries) {
      if (!entry?.date) continue;
      const wk = getWeekInfo(entry.date, todayDate).weekKey;
      countsByWeek[wk] = (countsByWeek[wk] || 0) + 1;
    }

    return [...availableWeekKeys].reverse().map((wk) => {
      const info = getWeekInfo(wk, todayDate);
      const label =
        wk.slice(0, 4) === todayYear
          ? info.rangeLabel
          : `${wk.slice(0, 4)}年 ${info.rangeLabel}`;
      return {
        weekKey: wk,
        label,
        count: countsByWeek[wk] || 0,
      };
    });
  }, [availableWeekKeys, entries, todayDate, todayYear]);

  const report = useMemo(
    () =>
      generateWeeklyReview(entries, dailyReviews, resolvedWeekKey, {
        isCurrentWeek,
        actualTodayDate: todayDate,
      }),
    [entries, dailyReviews, resolvedWeekKey, isCurrentWeek, todayDate]
  );
  const weekKey = report.week.weekKey;
  const weeklyMemorableId = weeklyReviews[weekKey]?.memorableEntryId || null;

  // 1週間の星空成果カード用に星座標を明示的な時系列順（古い順）で計算して柔らかい線でつなぐ
  const chronologicalStars = useMemo(() => {
    return [...report.weekEntries]
      .sort((a, b) => compareEntriesNewestFirst(b, a))
      .map((entry) => {
        const cat = getCategoryInfo(entry.category);
        const coords = computeMiniStarCoords(entry.id);
        return {
          id: entry.id,
          color: cat.color,
          x: coords.x,
          y: coords.y,
        };
      });
  }, [report.weekEntries]);

  const selectWeekAndClose = (nextWeekKey) => {
    setSelectedWeekKey(nextWeekKey);
    setIsWeekPickerOpen(false);
  };

  const handleStepWeek = (delta) => {
    const nextIdx = currentIdx + delta;
    if (nextIdx < 0 || nextIdx >= availableWeekKeys.length) return;
    selectWeekAndClose(availableWeekKeys[nextIdx]);
  };

  const selectedRangeDisplay =
    resolvedWeekKey.slice(0, 4) === todayYear
      ? report.week.rangeLabel
      : `${resolvedWeekKey.slice(0, 4)}年 ${report.week.rangeLabel}`;

  const weekSubject = isCurrentWeek ? '今週' : 'この週';
  const prevSubject = isCurrentWeek ? '先週' : '前週';

  return (
    <div className="weekly-review" id="weekly-review-panel">
      {/* 週ナビゲーター（1週ずつ遡る ‹/› ＋ 中央タップで週一覧から直接ジャンプ） */}
      <div
        className="period-navigator"
        id="weekly-period-navigator"
        aria-label="振り返る週の切り替え"
      >
        <button
          type="button"
          id="weekly-prev-btn"
          className="period-navigator__arrow"
          disabled={!canGoPrev}
          onClick={() => handleStepWeek(-1)}
          aria-label="前の週へ"
        >
          ‹
        </button>

        <div className="period-navigator__center">
          <button
            type="button"
            id="weekly-picker-toggle"
            className="period-navigator__picker-trigger"
            onClick={() => setIsWeekPickerOpen((prev) => !prev)}
            aria-expanded={isWeekPickerOpen}
            aria-controls="weekly-picker-list"
          >
            <span className="period-navigator__label" id="weekly-selected-label">
              {selectedRangeDisplay}
            </span>
            {isCurrentWeek && <span className="period-navigator__tag">今週</span>}
            {isLastWeek && (
              <span className="period-navigator__tag period-navigator__tag--sub">
                先週
              </span>
            )}
            <span
              className={
                isWeekPickerOpen
                  ? 'period-navigator__caret period-navigator__caret--open'
                  : 'period-navigator__caret'
              }
              aria-hidden="true"
            >
              ▾
            </span>
          </button>
          {!isCurrentWeek && (
            <button
              type="button"
              id="weekly-jump-current-btn"
              className="period-navigator__reset"
              onClick={() => selectWeekAndClose(currentWeekKey)}
            >
              今週へ
            </button>
          )}
        </div>

        <button
          type="button"
          id="weekly-next-btn"
          className="period-navigator__arrow"
          disabled={!canGoNext}
          onClick={() => handleStepWeek(1)}
          aria-label="次の週へ"
        >
          ›
        </button>
      </div>

      {/* 週一覧ジャンプピッカー */}
      {isWeekPickerOpen && (
        <div className="period-picker" id="weekly-picker-list">
          <div className="period-picker__head">
            <span>見たい週を選ぶ（全 {pickerWeeksDesc.length}週）</span>
            <button
              type="button"
              onClick={() => setIsWeekPickerOpen(false)}
              aria-label="週一覧を閉じる"
            >
              閉じる
            </button>
          </div>
          <ul
            className="period-picker__list"
            role="listbox"
            aria-label="記録週の一覧"
          >
            {pickerWeeksDesc.map((item) => {
              const isActive = item.weekKey === resolvedWeekKey;
              return (
                <li key={item.weekKey}>
                  <button
                    type="button"
                    id={`weekly-pick-${item.weekKey}`}
                    role="option"
                    aria-selected={isActive}
                    className={
                      isActive
                        ? 'period-picker__option period-picker__option--active'
                        : 'period-picker__option'
                    }
                    onClick={() => selectWeekAndClose(item.weekKey)}
                  >
                    <span className="period-picker__label">{item.label}</span>
                    {item.weekKey === currentWeekKey && (
                      <span className="period-navigator__tag">今週</span>
                    )}
                    {item.weekKey === prevWeekKey &&
                      item.weekKey !== currentWeekKey && (
                        <span className="period-navigator__tag period-navigator__tag--sub">
                          先週
                        </span>
                      )}
                    <span
                      className={
                        item.count > 0
                          ? 'period-picker__count period-picker__count--lit'
                          : 'period-picker__count'
                      }
                    >
                      {item.count > 0 ? `✦ ${item.count}件` : '0件'}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* ① 1週間の星空成果カード */}
      <article
        className="weekly-sky-card"
        id="weekly-sky-summary"
        aria-labelledby="weekly-summary-heading"
      >
        <div className="weekly-sky-card__canvas" aria-hidden="true">
          {chronologicalStars.length >= 2 && (
            <svg
              className="weekly-sky-card__lines"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
            >
              <polyline
                fill="none"
                stroke="rgba(244, 239, 224, 0.2)"
                strokeWidth="0.6"
                points={chronologicalStars
                  .map((s) => `${s.x.toFixed(1)},${s.y.toFixed(1)}`)
                  .join(' ')}
              />
            </svg>
          )}
          {chronologicalStars.map((star) => (
            <span
              key={star.id}
              className="weekly-sky-card__star"
              style={{
                left: `${star.x}%`,
                top: `${star.y}%`,
                '--star-color': star.color,
              }}
            />
          ))}
          <span className="weekly-sky-card__range">
            {report.week.rangeLabel}
          </span>
          <span className="weekly-sky-card__total-pill">
            ✦ {weekSubject} {report.totalCount}個の星
          </span>
        </div>

        <div className="weekly-sky-card__body">
          <h2 className="weekly-sky-card__headline" id="weekly-summary-heading">
            {report.headline}
          </h2>
          <p className="weekly-sky-card__detail">{report.detail}</p>

          {/* 月〜日の7日間の穏やかな記録リズム（休んだ日も責めない） */}
          <div
            className="week-days-strip"
            aria-label={`${weekSubject}の曜日ごとの記録数`}
          >
            {report.daysSummary.map((day) => (
              <div
                key={day.date}
                className={[
                  'week-day-pill',
                  day.count > 0 ? 'week-day-pill--lit' : '',
                  day.isToday ? 'week-day-pill--today' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                <span className="week-day-pill__label">{day.label}</span>
                <span className="week-day-pill__dot" aria-hidden="true">
                  {day.count > 0 ? '✦' : '·'}
                </span>
                <span className="week-day-pill__count">
                  {day.count > 0 ? day.count : ''}
                </span>
              </div>
            ))}
          </div>

          {report.totalCount === 0 && isCurrentWeek && (
            <button
              type="button"
              id="weekly-empty-record-btn"
              className="discovery-card__action"
              onClick={onOpenRecordSheet}
            >
              ✦ 今週の最初の星を残す
            </button>
          )}
        </div>
      </article>

      {/* ② 前週との穏やかな比較 */}
      <article
        className="review-section-card"
        id="weekly-comparison-card"
        aria-labelledby="weekly-comparison-heading"
      >
        <div className="review-section-card__head">
          <h2
            className="review-section-card__title"
            id="weekly-comparison-heading"
          >
            {prevSubject}との比較
          </h2>
          <div className="weekly-comparison__counts">
            <span className="weekly-comparison__pill">
              {prevSubject} {report.prevCount}件
            </span>
            <span className="weekly-comparison__arrow" aria-hidden="true">
              →
            </span>
            <span className="weekly-comparison__pill weekly-comparison__pill--now">
              {weekSubject} {report.totalCount}件
            </span>
          </div>
        </div>
        <p className="weekly-comparison__text">{report.comparisonText}</p>
      </article>

      {/* ③ カテゴリー別の週間記録数 */}
      <article
        className="review-section-card"
        id="weekly-category-summary"
        aria-labelledby="weekly-category-heading"
      >
        <div className="review-section-card__head">
          <h2
            className="review-section-card__title"
            id="weekly-category-heading"
          >
            {weekSubject}のカテゴリー別
          </h2>
          <span className="review-section-card__meta">
            合計 {report.totalCount}件
          </span>
        </div>

        <div className="category-breakdown">
          {report.categorySummary.map((cat) => {
            const ratio =
              report.totalCount > 0
                ? Math.round((cat.count / report.totalCount) * 100)
                : 0;
            return (
              <div key={cat.id} className="category-breakdown__row">
                <div className="category-breakdown__label-group">
                  <span
                    className="category-breakdown__dot"
                    style={{ backgroundColor: cat.color }}
                    aria-hidden="true"
                  />
                  <span className="category-breakdown__name">{cat.label}</span>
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
                <span className="category-breakdown__count">{cat.count}件</span>
              </div>
            );
          })}
        </div>
      </article>

      {/* ④ デイリーで選んだ印象的な選択 ＋ 週の振り返り質問（任意） */}
      {report.weekEntries.length > 0 && (
        <article
          className="review-section-card"
          id="weekly-question-card"
          aria-labelledby="weekly-question-heading"
        >
          <div className="review-section-card__head">
            <h2
              className="review-section-card__title"
              id="weekly-question-heading"
            >
              {weekSubject}の印象的だった選択
            </h2>
            <span className="review-section-card__opt">任意</span>
          </div>

          {report.dailyMemorableEntries.length > 0 && (
            <div className="weekly-daily-picks">
              <p className="weekly-daily-picks__label">
                デイリー振り返りで印をつけた選択
              </p>
              <ul className="weekly-daily-picks__list">
                {report.dailyMemorableEntries.map((entry) => {
                  const cat = getCategoryInfo(entry.category);
                  return (
                    <li key={entry.id} className="weekly-daily-picks__item">
                      <span
                        className="weekly-daily-picks__dot"
                        style={{ backgroundColor: cat.color }}
                        aria-hidden="true"
                      />
                      <span className="weekly-daily-picks__date">
                        {formatSlashDate(entry.date)}
                      </span>
                      <span className="weekly-daily-picks__text">
                        {entry.content}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <p className="daily-question__prompt">
            {weekSubject}、いちばん心に残っている選択はどれですか？
          </p>
          <p className="daily-question__hint">
            1つタップして{weekSubject}のハイライトに残せます（任意）
          </p>

          <div
            className="memorable-options"
            role="group"
            aria-label={`${weekSubject}いちばん心に残っている選択`}
          >
            {report.weekEntries.map((entry) => {
              const cat = getCategoryInfo(entry.category);
              const isPicked = weeklyMemorableId === entry.id;
              return (
                <button
                  key={entry.id}
                  id={`weekly-memorable-option-${entry.id}`}
                  type="button"
                  className={
                    isPicked
                      ? 'memorable-option memorable-option--picked'
                      : 'memorable-option'
                  }
                  onClick={() =>
                    onSelectWeeklyMemorable(weekKey, isPicked ? null : entry.id)
                  }
                  aria-pressed={isPicked}
                >
                  <span
                    className="memorable-option__dot"
                    style={{ backgroundColor: cat.color }}
                    aria-hidden="true"
                  />
                  <span className="weekly-option__date">
                    {formatSlashDate(entry.date)}
                  </span>
                  <span className="memorable-option__text">
                    {entry.content}
                  </span>
                  {isPicked && (
                    <span className="memorable-option__badge">
                      ✦ {isCurrentWeek ? '今週の星' : 'この週の星'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </article>
      )}

      {/* ⑤ 対象週の活動一覧 */}
      {report.weekEntries.length > 0 && (
        <article
          className="review-section-card"
          id="weekly-entries-list"
          aria-labelledby="weekly-entries-heading"
        >
          <div className="review-section-card__head">
            <h2
              className="review-section-card__title"
              id="weekly-entries-heading"
            >
              {weekSubject}の活動一覧
            </h2>
            <span className="review-section-card__meta">
              {report.weekEntries.length}件
            </span>
          </div>

          <ul className="weekly-entry-list">
            {report.weekEntries.map((entry) => {
              const cat = getCategoryInfo(entry.category);
              const isWeeklyStar = weeklyMemorableId === entry.id;
              return (
                <li key={entry.id} className="weekly-entry-item">
                  <div className="weekly-entry-item__meta">
                    <span className="weekly-entry-item__date">
                      {formatSlashDate(entry.date)}
                    </span>
                    <span
                      className="reflection-item__badge"
                      style={{
                        backgroundColor: cat.softBg,
                        color: cat.color,
                      }}
                    >
                      {cat.label}
                    </span>
                    {isWeeklyStar && (
                      <span className="reflection-item__memorable-tag">
                        ✦ {isCurrentWeek ? '今週の星' : 'この週の星'}
                      </span>
                    )}
                  </div>
                  <p className="weekly-entry-item__content">{entry.content}</p>
                  {entry.reflectedReason && (
                    <p className="weekly-entry-item__reflection">
                      ✦ 振り返りの気づき：{entry.reflectedReason}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </article>
      )}
    </div>
  );
}
