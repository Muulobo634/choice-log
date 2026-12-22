import { CATEGORIES, getCategoryInfo } from '../constants/choices.js';
import { getLocalDateString, getYesterdayDateString } from './storage.js';

const CATEGORY_GENTLE_NOTES = {
  learn: '新しいことや知識に目を向ける時間があったようです。',
  create: '自分の手で形にしたり工夫したりする時間があったようです。',
  connect: '誰かとのつながりややり取りを大切にした一日のようです。',
  play: '心をほぐしたり、好きなことを楽しむ時間を持てたようです。',
  work: '目の前の仕事や役割にコツコツ向き合う時間があったようです。',
  other: 'さまざまな角度から自分の選択を残せています。',
};

const OTHER_CATEGORY_SUMMARY_META = {
  id: 'other',
  label: 'その他',
  subtitle: 'その他の選択',
  color: '#B8C4D4',
  softBg: 'rgba(184, 196, 212, 0.15)',
};

/**
 * 記録配列からカテゴリー別集計リストを作成する
 * 未知カテゴリーが含まれる場合のみ「その他」行を動的に追加し、合計件数との整合性を保ちます。
 */
function buildCategorySummary(entries) {
  const countsById = Object.fromEntries(CATEGORIES.map((cat) => [cat.id, 0]));
  let otherCount = 0;

  for (const entry of entries) {
    if (Object.prototype.hasOwnProperty.call(countsById, entry.category)) {
      countsById[entry.category] += 1;
    } else {
      otherCount += 1;
    }
  }

  const summary = CATEGORIES.map((cat) => ({
    ...cat,
    count: countsById[cat.id] || 0,
  }));

  if (otherCount > 0) {
    summary.push({
      ...OTHER_CATEGORY_SUMMARY_META,
      count: otherCount,
    });
  }

  return summary;
}

/**
 * デイリーレビューで切り替え可能な日付一覧（古い順）を返す
 * 「今日」「昨日」に加えて、これまで記録があるすべての日付を含めます（記録ゼロの空白日は挟まず、気持ちよく遡れる設計）。
 */
export function getAvailableDailyDates(allEntries, todayDateStr) {
  const dateSet = new Set([todayDateStr, getYesterdayDateString(todayDateStr)]);
  for (const entry of allEntries) {
    if (entry?.date && entry.date <= todayDateStr) {
      dateSet.add(entry.date);
    }
  }
  return Array.from(dateSet).sort((a, b) => a.localeCompare(b));
}

/**
 * 外部AIを使わないルールベース方式で「小さな発見」を生成する
 * 記録が少ない日は利用者の性格や行動傾向を勝手に推測せず、事実だけを穏やかに伝えます。
 */
export function generateDailyReview(targetEntries, options = {}) {
  const { isToday = true } = options;
  const daySubject = isToday ? '今日' : 'この日';
  const totalCount = targetEntries.length;
  const categorySummary = buildCategorySummary(targetEntries);

  const reasonCounts = {};
  for (const entry of targetEntries) {
    if (entry.reasonPreset) {
      reasonCounts[entry.reasonPreset] =
        (reasonCounts[entry.reasonPreset] || 0) + 1;
    }
  }

  const activeCategories = categorySummary.filter((c) => c.count > 0);
  const maxCount = Math.max(0, ...categorySummary.map((c) => c.count));
  const topCategories = categorySummary.filter(
    (c) => c.count === maxCount && c.count > 0
  );

  // 0件のとき
  if (totalCount === 0) {
    return {
      totalCount: 0,
      categorySummary,
      headline: isToday
        ? '今日の記録はまだありません'
        : 'この日の記録はありません',
      detail: isToday
        ? 'すべての行動を記録しなくても大丈夫です。気が向いたときに、今日の選択をひとつだけ星に残してみてください。'
        : '記録がない日があっても大丈夫です。自分のペースでまた気が向いた日に星を残していきましょう。',
      reasonNote: null,
    };
  }

  // 1件のとき（少ない記録から勝手に傾向を推測しない）
  if (totalCount === 1) {
    const onlyEntry = targetEntries[0];
    const cat = getCategoryInfo(onlyEntry.category);
    return {
      totalCount: 1,
      categorySummary,
      headline: `${daySubject}は「${cat.label}」の選択を1つ記録しました。`,
      detail: isToday
        ? 'ひとつでも星に残せたことが、今日の確かな記録です。もう少し記録が増えると、一日の傾向も見えてきます。'
        : 'ひとつでも星に残せたことが、この日の確かな記録です。',
      reasonNote: null,
    };
  }

  // 2件以上のとき（事実をもとにした穏やかな発見）
  const headline = `${daySubject}は${totalCount}つの選択を記録しました。`;
  let detail;

  if (topCategories.length === 1 && maxCount >= 2) {
    const top = topCategories[0];
    detail = `${daySubject}は「${top.label}」に関する選択が${top.count}件と多く記録されました。${CATEGORY_GENTLE_NOTES[top.id] || ''}`;
  } else if (activeCategories.length >= 3) {
    detail = `${activeCategories.length}つのカテゴリーにわたって、いろいろな過ごし方を選んだ一日のようです。`;
  } else if (topCategories.length >= 2) {
    const names = topCategories.map((c) => `「${c.label}」`).join('と');
    detail = `${names}の選択がバランスよく並んでいます。自分のペースで一日を過ごせているようです。`;
  } else {
    detail = `${daySubject}の選択が静かに夜空へ積み上がっています。`;
  }

  // 選択理由が入力されている場合のみ、事実ベースの補足（推測はしない）
  let reasonNote = null;
  const reasonEntries = Object.entries(reasonCounts).sort(
    (a, b) => b[1] - a[1]
  );
  if (reasonEntries.length > 0) {
    const [topReason, topReasonCount] = reasonEntries[0];
    if (topReasonCount >= 2) {
      reasonNote = `選んだ理由には「${topReason}」が${topReasonCount}回選ばれています。`;
    } else if (reasonEntries.length === 1) {
      reasonNote = `選んだ理由として「${topReason}」が記録されています。`;
    }
  }

  return {
    totalCount,
    categorySummary,
    headline,
    detail,
    reasonNote,
  };
}

const WEEKDAY_LABELS = ['月', '火', '水', '木', '金', '土', '日'];

function parseLocalDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function addDays(dateObj, days) {
  const next = new Date(dateObj);
  next.setDate(next.getDate() + days);
  return next;
}

/**
 * 基準日が含まれる「対象週（月〜日）」と「前週（月〜日）」の日付範囲を返す
 */
export function getWeekInfo(targetDateStr, actualTodayDateStr = targetDateStr) {
  const baseDate = parseLocalDate(targetDateStr);
  // getDay(): 日=0, 月=1 ... 土=6 -> 月曜始まり(0..6)に変換
  const mondayOffset = (baseDate.getDay() + 6) % 7;
  const weekStartDate = addDays(baseDate, -mondayOffset);
  const weekEndDate = addDays(weekStartDate, 6);
  const prevStartDate = addDays(weekStartDate, -7);
  const prevEndDate = addDays(weekStartDate, -1);

  const days = WEEKDAY_LABELS.map((label, idx) => {
    const d = addDays(weekStartDate, idx);
    const localStr = getLocalDateString(d);
    return {
      label,
      date: localStr,
      dayNum: d.getDate(),
      isToday: localStr === actualTodayDateStr,
    };
  });

  const formatMD = (d) => `${d.getMonth() + 1}月${d.getDate()}日`;

  return {
    weekKey: getLocalDateString(weekStartDate),
    startDate: getLocalDateString(weekStartDate),
    endDate: getLocalDateString(weekEndDate),
    prevStartDate: getLocalDateString(prevStartDate),
    prevEndDate: getLocalDateString(prevEndDate),
    rangeLabel: `${formatMD(weekStartDate)} 〜 ${formatMD(weekEndDate)}`,
    days,
  };
}

/**
 * ウィークリーレビューで切り替え可能な週（月曜日の日付キー・古い順）一覧を返す
 * 「今週」「先週」に加えて、これまで記録があるすべての週を含めます。
 */
export function getAvailableWeekKeys(allEntries, todayDateStr) {
  const currentWeek = getWeekInfo(todayDateStr, todayDateStr);
  const weekKeySet = new Set([currentWeek.weekKey, currentWeek.prevStartDate]);

  for (const entry of allEntries) {
    if (entry?.date && entry.date <= currentWeek.endDate) {
      const info = getWeekInfo(entry.date, todayDateStr);
      weekKeySet.add(info.weekKey);
    }
  }

  return Array.from(weekKeySet).sort((a, b) => a.localeCompare(b));
}

/**
 * ルールベース方式でウィークリーレビューを生成する
 * 前週より少ない場合も決して責めず、穏やかなトーンで1週間の成果を伝えます。
 */
export function generateWeeklyReview(
  allEntries,
  dailyReviews,
  targetDateStr,
  options = {}
) {
  const actualTodayDateStr = options.actualTodayDate || targetDateStr;
  const week = getWeekInfo(targetDateStr, actualTodayDateStr);
  const currentWeekKey = getWeekInfo(actualTodayDateStr, actualTodayDateStr).weekKey;
  const isCurrentWeek =
    options.isCurrentWeek !== undefined
      ? options.isCurrentWeek
      : week.weekKey === currentWeekKey;

  const weekSubject = isCurrentWeek ? '今週' : 'この週';
  const prevSubject = isCurrentWeek ? '先週' : '前週';

  const weekEntries = allEntries.filter(
    (e) => e.date >= week.startDate && e.date <= week.endDate
  );
  const prevEntries = allEntries.filter(
    (e) => e.date >= week.prevStartDate && e.date <= week.prevEndDate
  );

  const categorySummary = buildCategorySummary(weekEntries);
  const countsByDate = {};

  for (const entry of weekEntries) {
    countsByDate[entry.date] = (countsByDate[entry.date] || 0) + 1;
  }

  const daysSummary = week.days.map((day) => ({
    ...day,
    count: countsByDate[day.date] || 0,
  }));

  const activeDaysCount = daysSummary.filter((d) => d.count > 0).length;
  const totalCount = weekEntries.length;
  const prevCount = prevEntries.length;

  // 対象週のデイリーレビューで「印象的」に選ばれた記録を集める
  const dailyMemorableIds = new Set(
    week.days
      .map((d) => dailyReviews?.[d.date]?.memorableEntryId)
      .filter(Boolean)
  );
  const dailyMemorableEntries = weekEntries.filter((e) =>
    dailyMemorableIds.has(e.id)
  );

  // 前週との穏やかな比較メッセージ
  let comparisonText;
  if (totalCount === 0 && prevCount === 0) {
    comparisonText = isCurrentWeek
      ? '今週の夜空はこれから育ちます。ひとつでも星を残すと、ここに1週間の軌跡が浮かびます。'
      : 'この週と前週の記録はありませんでした。休む週も大切な自分のペースです。';
  } else if (prevCount === 0) {
    comparisonText = `${weekSubject}は新しく${totalCount}つの星が灯りました。自分のペースで素敵なスタートが切れています。`;
  } else if (totalCount > prevCount) {
    const diff = totalCount - prevCount;
    comparisonText = `${prevSubject}（${prevCount}件）より ${diff}件多く星を残せました。少しずつ記録が暮らしに馴染んできているようです。`;
  } else if (totalCount === prevCount) {
    comparisonText = `${prevSubject}と同じ ${totalCount}件の星が灯っています。落ち着いたリズムで記録を続けられています。`;
  } else {
    comparisonText = `${prevSubject}（${prevCount}件）よりゆったりめの ${totalCount}件でした。記録が少ない週も、大切な自分のペースです。`;
  }

  // まとめメッセージ（ルールベース）
  const maxCatCount = Math.max(0, ...categorySummary.map((c) => c.count));
  const topCats = categorySummary.filter(
    (c) => c.count === maxCatCount && c.count > 0
  );

  let headline;
  let detail;
  if (totalCount === 0) {
    headline = isCurrentWeek
      ? '今週の星はまだこれからです'
      : 'この週の記録はありませんでした';
    detail = isCurrentWeek
      ? '毎日の記録は必須ではありません。気が向いた日にひとつ残すだけでも、週末の空は少しずつ豊かになっていきます。'
      : '毎日の記録は必須ではありません。また思い出した週の星を眺めてみてください。';
  } else if (totalCount <= 2) {
    headline = `${weekSubject}は${totalCount}つの星を夜空に残しました。`;
    detail =
      '少ない数でも、振り返るきっかけを残せたことが確かな成果です。';
  } else if (topCats.length === 1) {
    headline = `${weekSubject}は${activeDaysCount}日間で${totalCount}つの星が灯りました。`;
    detail = `とくに「${topCats[0].label}」の選択が${topCats[0].count}件と多く並んでいます。${CATEGORY_GENTLE_NOTES[topCats[0].id] || ''}`;
  } else if (topCats.length >= 2) {
    const names = topCats.map((c) => `「${c.label}」`).join('と');
    headline = `${weekSubject}は${activeDaysCount}日間で${totalCount}つの星が灯りました。`;
    detail = `${names}を中心に、バランスよく選択を重ねた1週間でした。`;
  } else {
    headline = `${weekSubject}は${activeDaysCount}日間で${totalCount}つの星が灯りました。`;
    detail = `${weekSubject}の選択が静かに夜空へ積み上がっています。`;
  }

  return {
    week,
    isCurrentWeek,
    totalCount,
    prevCount,
    activeDaysCount,
    weekEntries,
    categorySummary,
    daysSummary,
    dailyMemorableEntries,
    headline,
    detail,
    comparisonText,
  };
}
