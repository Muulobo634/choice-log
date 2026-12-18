import { CATEGORY_MAP } from '../../constants/choices';
import { generateWeeklyReview } from '../../utils/reviewGenerator';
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

function formatShortDate(dateStr) {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${Number(parts[1])}/${Number(parts[2])}`;
}

export default function WeeklyReview({
  todayDate,
  entries,
  dailyReviews,
  weeklyReviews,
  onSelectWeeklyMemorable,
  onOpenRecordSheet,
}) {
  const report = generateWeeklyReview(entries, dailyReviews, todayDate);
  const weekKey = report.week.weekKey;
  const weeklyMemorableId = weeklyReviews[weekKey]?.memorableEntryId || null;

  // 1週間の星空成果カード用に星座標を計算（古い順に並べて柔らかい線でつなぐ）
  const chronologicalStars = [...report.weekEntries]
    .reverse()
    .map((entry) => {
      const cat = CATEGORY_MAP[entry.category] || CATEGORY_MAP.learn;
      const coords = computeMiniStarCoords(entry.id);
      return {
        id: entry.id,
        color: cat.color,
        x: coords.x,
        y: coords.y,
      };
    });

  return (
    <div className="weekly-review" id="weekly-review-panel">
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
            ✦ 今週 {report.totalCount}個の星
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
            aria-label="今週の曜日ごとの記録数"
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

          {report.totalCount === 0 && (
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
            先週との比較
          </h2>
          <div className="weekly-comparison__counts">
            <span className="weekly-comparison__pill">
              先週 {report.prevCount}件
            </span>
            <span className="weekly-comparison__arrow" aria-hidden="true">
              →
            </span>
            <span className="weekly-comparison__pill weekly-comparison__pill--now">
              今週 {report.totalCount}件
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
            今週のカテゴリー別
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

      {/* ④ デイリーで選んだ印象的な選択 ＋ 今週の振り返り質問（任意） */}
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
              今週の印象的だった選択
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
                  const cat = CATEGORY_MAP[entry.category] || CATEGORY_MAP.learn;
                  return (
                    <li key={entry.id} className="weekly-daily-picks__item">
                      <span
                        className="weekly-daily-picks__dot"
                        style={{ backgroundColor: cat.color }}
                        aria-hidden="true"
                      />
                      <span className="weekly-daily-picks__date">
                        {formatShortDate(entry.date)}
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
            今週、いちばん心に残っている選択はどれですか？
          </p>
          <p className="daily-question__hint">
            1つタップして今週のハイライトに残せます（任意）
          </p>

          <div
            className="memorable-options"
            role="group"
            aria-label="今週いちばん心に残っている選択"
          >
            {report.weekEntries.map((entry) => {
              const cat = CATEGORY_MAP[entry.category] || CATEGORY_MAP.learn;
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
                    {formatShortDate(entry.date)}
                  </span>
                  <span className="memorable-option__text">
                    {entry.content}
                  </span>
                  {isPicked && (
                    <span className="memorable-option__badge">
                      ✦ 今週の星
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </article>
      )}

      {/* ⑤ 今週の活動一覧 */}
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
              今週の活動一覧
            </h2>
            <span className="review-section-card__meta">
              {report.weekEntries.length}件
            </span>
          </div>

          <ul className="weekly-entry-list">
            {report.weekEntries.map((entry) => {
              const cat = CATEGORY_MAP[entry.category] || CATEGORY_MAP.learn;
              const isWeeklyStar = weeklyMemorableId === entry.id;
              return (
                <li key={entry.id} className="weekly-entry-item">
                  <div className="weekly-entry-item__meta">
                    <span className="weekly-entry-item__date">
                      {formatShortDate(entry.date)}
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
                        ✦ 今週の星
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
