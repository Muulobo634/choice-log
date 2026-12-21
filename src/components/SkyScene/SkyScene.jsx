import { useMemo, useState } from 'react';
import { getCategoryInfo } from '../../constants/choices';
import { getCurrentConstellationPeriod } from '../../constants/constellations';
import { formatShortDate } from '../../utils/dateFormat';
import { compareIsoTimestamps } from '../../utils/storage';
import './SkyScene.css';

// 2週間内に大量記録された場合も夜空の静けさとタップしやすさを保つための表示上限
const MAX_COMPANION_STARS = 36;

/**
 * 星座の主要星数を超えて記録された「おとも星（追加の選択）」の配置座標を計算
 */
function computeCompanionStarCoords(id) {
  let hashX = 2166136261;
  let hashY = 16777619;
  for (let i = 0; i < id.length; i += 1) {
    const code = id.charCodeAt(i);
    hashX = Math.imul(hashX ^ code, 16777619);
    hashY = Math.imul(hashY ^ (code + i * 31), 2166136261);
  }
  const normX = (hashX >>> 0) / 4294967295;
  const normY = (hashY >>> 0) / 4294967295;

  // 星座の中央を避けつつ左右や上部の夜空へ自然に散らす
  const x = normX < 0.5 ? 8 + normX * 40 : 72 + (normX - 0.5) * 42;
  const y = 14 + normY * 52;
  const twinkleDelay = `${((normX * 4.2) % 4).toFixed(2)}s`;
  const twinkleDuration = `${(3.6 + normY * 2.4).toFixed(2)}s`;

  return { x, y, twinkleDelay, twinkleDuration };
}

export default function SkyScene({ entries, todayDate, newlyAddedId }) {
  const [selectedStarId, setSelectedStarId] = useState(null);
  const [showConstellationInfo, setShowConstellationInfo] = useState(false);

  const period = useMemo(
    () => getCurrentConstellationPeriod(todayDate),
    [todayDate]
  );
  const { constellation } = period;
  const totalSlots = constellation.stars.length;

  // 現在の2週間サイクルに属する記録を「記録日昇順 → createdAt昇順」で並べる（1件目が星座の1つ目の星を灯す）
  const periodEntries = useMemo(() => {
    return entries
      .filter(
        (entry) =>
          entry.date >= period.startDate && entry.date <= period.endDate
      )
      .sort((a, b) => {
        if (a.date !== b.date) {
          return a.date < b.date ? -1 : 1;
        }
        const cmp = compareIsoTimestamps(a.createdAt, b.createdAt);
        if (cmp !== 0) return cmp;
        if (a.id === b.id) return 0;
        return a.id < b.id ? -1 : 1;
      });
  }, [entries, period.startDate, period.endDate]);

  const litCount = Math.min(periodEntries.length, totalSlots);
  const isCompleted = litCount >= totalSlots;

  // 星座の主要星スロットと記録を対応付け
  const constellationNodes = useMemo(() => {
    return constellation.stars.map((starDef, idx) => ({
      index: idx,
      starName: starDef.name,
      x: starDef.x,
      y: starDef.y,
      entry: periodEntries[idx] || null,
    }));
  }, [constellation.stars, periodEntries]);

  // 主要星数を超えて記録された分は新しい記録を優先して最大36個まで「おとも星」として描画
  const companionStars = useMemo(() => {
    const overflow = periodEntries.slice(totalSlots);
    const visibleOverflow =
      overflow.length > MAX_COMPANION_STARS
        ? overflow.slice(-MAX_COMPANION_STARS)
        : overflow;
    return visibleOverflow.map((entry) => ({
      entry,
      coords: computeCompanionStarCoords(entry.id),
    }));
  }, [periodEntries, totalSlots]);

  // 選択中の星はIDから最新の記録を引くため、編集や削除後も常に最新内容が表示される
  const activeMemory = useMemo(() => {
    if (!selectedStarId) return null;
    const nodeMatch = constellationNodes.find(
      (node) => node.entry?.id === selectedStarId
    );
    if (nodeMatch) {
      return { entry: nodeMatch.entry, starName: nodeMatch.starName };
    }
    const companionMatch = companionStars.find(
      (item) => item.entry.id === selectedStarId
    );
    if (companionMatch) {
      return { entry: companionMatch.entry, starName: null };
    }
    return null;
  }, [selectedStarId, constellationNodes, companionStars]);

  const activeCategory = activeMemory
    ? getCategoryInfo(activeMemory.entry.category)
    : null;

  const handleBackgroundClick = (event) => {
    if (event.target === event.currentTarget) {
      setSelectedStarId(null);
      setShowConstellationInfo(false);
    }
  };

  return (
    <section
      className="sky-scene"
      id="sky-scene"
      aria-label={`美星町の夜空と${constellation.name}`}
      onClick={handleBackgroundClick}
    >
      {/* 岡山県井原市・美星町をイメージしたリアルな夜空と高原の背景 */}
      <div className="sky-scene__backdrop" aria-hidden="true" />
      <div className="sky-scene__vignette" aria-hidden="true" />
      <div className="sky-scene__scrim-top" aria-hidden="true" />
      <div className="sky-scene__scrim-bottom" aria-hidden="true" />

      {/* 2週間の季節の星座レイヤー（ガイド線 ＆ 灯った星座線） */}
      <div className="sky-scene__stage" onClick={handleBackgroundClick}>
        <svg
          className="sky-scene__constellation-svg"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <filter id="constellation-glow">
              <feGaussianBlur stdDeviation="0.6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {constellation.lines.map(([fromIdx, toIdx]) => {
            const from = constellationNodes[fromIdx];
            const to = constellationNodes[toIdx];
            if (!from || !to) return null;
            const bothLit = Boolean(from.entry && to.entry);

            return (
              <line
                key={`${fromIdx}-${toIdx}`}
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                className={
                  bothLit
                    ? 'constellation-line constellation-line--lit'
                    : 'constellation-line constellation-line--guide'
                }
                filter={bothLit ? 'url(#constellation-glow)' : undefined}
              />
            );
          })}
        </svg>

        {/* 星座の主要星（未点灯ガイド星 ＆ 記録で灯った星） */}
        {constellationNodes.map((node) => {
          if (!node.entry) {
            return (
              <span
                key={`guide-${node.index}`}
                className="constellation-guide-star"
                style={{ left: `${node.x}%`, top: `${node.y}%` }}
                aria-hidden="true"
              />
            );
          }

          const entry = node.entry;
          const category = getCategoryInfo(entry.category);
          const isToday = entry.date === todayDate;
          const isNew = entry.id === newlyAddedId;
          const isSelected = activeMemory?.entry.id === entry.id;

          return (
            <button
              key={entry.id}
              id={`sky-star-${entry.id}`}
              type="button"
              className={[
                'choice-star',
                'choice-star--constellation',
                isToday ? 'choice-star--today' : '',
                isNew ? 'choice-star--new' : '',
                isSelected ? 'choice-star--selected' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              style={{
                left: `${node.x}%`,
                top: `${node.y}%`,
                '--star-color': category.color,
                '--twinkle-delay': `${(node.index * 0.55) % 4}s`,
                '--twinkle-duration': `${3.8 + (node.index % 3) * 0.7}s`,
              }}
              onClick={() => {
                setShowConstellationInfo(false);
                setSelectedStarId((prev) =>
                  prev === entry.id ? null : entry.id
                );
              }}
              aria-label={`${constellation.name}の星「${node.starName}」（${category.label}）：${entry.content}`}
            >
              <span className="choice-star__halo" aria-hidden="true" />
              <span className="choice-star__rays" aria-hidden="true" />
              <span className="choice-star__core" aria-hidden="true" />
              {isNew && (
                <>
                  <span className="choice-star__ripple" aria-hidden="true" />
                  <span
                    className="choice-star__ripple choice-star__ripple--outer"
                    aria-hidden="true"
                  />
                </>
              )}
            </button>
          );
        })}

        {/* 星座完成後に追加された選択の星（周囲に静かに輝くおとも星） */}
        {companionStars.map(({ entry, coords }) => {
          const category = getCategoryInfo(entry.category);
          const isNew = entry.id === newlyAddedId;
          const isSelected = activeMemory?.entry.id === entry.id;

          return (
            <button
              key={entry.id}
              id={`sky-star-${entry.id}`}
              type="button"
              className={[
                'choice-star',
                'choice-star--companion',
                isNew ? 'choice-star--new' : '',
                isSelected ? 'choice-star--selected' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              style={{
                left: `${coords.x}%`,
                top: `${coords.y}%`,
                '--star-color': category.color,
                '--twinkle-delay': coords.twinkleDelay,
                '--twinkle-duration': coords.twinkleDuration,
              }}
              onClick={() => {
                setShowConstellationInfo(false);
                setSelectedStarId((prev) =>
                  prev === entry.id ? null : entry.id
                );
              }}
              aria-label={`${formatShortDate(entry.date)}の選択（${category.label}）：${entry.content}`}
            >
              <span className="choice-star__halo" aria-hidden="true" />
              <span className="choice-star__rays" aria-hidden="true" />
              <span className="choice-star__core" aria-hidden="true" />
              {isNew && (
                <>
                  <span className="choice-star__ripple" aria-hidden="true" />
                  <span
                    className="choice-star__ripple choice-star__ripple--outer"
                    aria-hidden="true"
                  />
                </>
              )}
            </button>
          );
        })}
      </div>

      {/* 星座バッジ（今の2週間の星座名・進捗・タップで豆知識を表示） */}
      <div className="sky-scene__constellation-bar">
        <button
          type="button"
          id="constellation-info-btn"
          className={
            isCompleted
              ? 'constellation-pill constellation-pill--complete'
              : 'constellation-pill'
          }
          onClick={() => {
            setSelectedStarId(null);
            setShowConstellationInfo((prev) => !prev);
          }}
          aria-expanded={showConstellationInfo}
        >
          <span className="constellation-pill__icon" aria-hidden="true">
            ✦
          </span>
          <span className="constellation-pill__name">
            {period.periodLabel}：{constellation.name}
          </span>
          <span className="constellation-pill__progress">
            {isCompleted ? '完成' : `${litCount} / ${totalSlots}`}
          </span>
        </button>
      </div>

      {/* 星座バッジをタップしたときの静かな案内カード */}
      {showConstellationInfo && !activeMemory && (
        <div
          className="sky-scene__memory-card"
          id="constellation-info-card"
          role="status"
        >
          <div className="sky-scene__memory-meta">
            <span className="sky-scene__memory-cat">
              ✦ {constellation.name}（{period.rangeLabel}）
            </span>
            <button
              type="button"
              className="sky-scene__memory-close"
              onClick={() => setShowConstellationInfo(false)}
              aria-label="星座の案内を閉じる"
            >
              ×
            </button>
          </div>
          <p className="sky-scene__memory-content">{constellation.subtitle}</p>
          <p className="sky-scene__memory-sub">
            {isCompleted
              ? 'この2週間の星座が夜空に完成しました。追加の記録はまわりの星として輝き続けます。'
              : `2週間のあいだに選択をあと${totalSlots - litCount}つ星に残すと、${constellation.name}の形が結ばれます。`}
          </p>
        </div>
      )}

      {/* 星をタップしたときにそっと浮かぶ記憶のポップオーバー */}
      {activeMemory && activeCategory && (
        <div
          className="sky-scene__memory-card"
          id="sky-memory-popover"
          role="status"
        >
          <div className="sky-scene__memory-meta">
            <span
              className="sky-scene__memory-dot"
              style={{ backgroundColor: activeCategory.color }}
              aria-hidden="true"
            />
            <span className="sky-scene__memory-cat">
              {activeCategory.label}
            </span>
            {activeMemory.starName && (
              <span className="sky-scene__memory-star-name">
                ✦ {activeMemory.starName}
              </span>
            )}
            <span className="sky-scene__memory-date">
              {formatShortDate(activeMemory.entry.date)}
            </span>
            <button
              type="button"
              id="close-star-memory-btn"
              className="sky-scene__memory-close"
              onClick={() => setSelectedStarId(null)}
              aria-label="星のメモを閉じる"
            >
              ×
            </button>
          </div>
          <p className="sky-scene__memory-content">
            {activeMemory.entry.content}
          </p>
        </div>
      )}

      {/* 記録が0件のときの穏やかな案内 */}
      {periodEntries.length === 0 && !showConstellationInfo && (
        <div className="sky-scene__empty-whisper">
          <p className="sky-scene__empty-sub">
            今日の小さな選択で、{constellation.name}の最初の星を灯してみませんか
          </p>
        </div>
      )}
    </section>
  );
}
