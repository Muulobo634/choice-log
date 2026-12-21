import { CATEGORY_MAP } from '../constants/choices.js';

const STORAGE_KEY = 'choice_log_v1_entries';
const DAILY_REVIEWS_KEY = 'choice_log_v1_daily_reviews';
const WEEKLY_REVIEWS_KEY = 'choice_log_v1_weekly_reviews';

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const SAFE_CATEGORY_ID_PATTERN = /^[a-z0-9_-]{1,32}$/i;
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * 利用者の端末のローカル時刻で YYYY-MM-DD を返す関数
 * （UTC基準だと日本時間の午前9時前に前日扱いになる不具合を防ぎます）
 */
export function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * 指定日（YYYY-MM-DD）の1日前（昨日）のローカル日付文字列を返す
 * 月初・年始・うるう年も端末のローカル暦で正確に計算します。
 */
export function getYesterdayDateString(todayDateStr = getLocalDateString()) {
  if (typeof todayDateStr === 'string' && DATE_KEY_PATTERN.test(todayDateStr)) {
    const [year, month, day] = todayDateStr.split('-').map(Number);
    return getLocalDateString(new Date(year, month - 1, day - 1));
  }
  const now = new Date();
  return getLocalDateString(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  );
}

/**
 * カテゴリーIDが安全な文字列形式か確認する
 * 将来追加されたカテゴリーや旧バージョンでの復元時に、元のカテゴリーIDを無言で書き換えないための処理です。
 */
function sanitizeCategoryId(rawCategory) {
  if (typeof rawCategory !== 'string') return 'learn';
  const trimmed = rawCategory.trim();
  if (!trimmed || DANGEROUS_KEYS.has(trimmed)) return 'learn';
  if (Object.prototype.hasOwnProperty.call(CATEGORY_MAP, trimmed)) {
    return trimmed;
  }
  return SAFE_CATEGORY_ID_PATTERN.test(trimmed) ? trimmed : 'learn';
}

/**
 * 1件の記録が正しい形かを検証・整形する安全チェック関数
 */
function sanitizeEntry(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (typeof raw.id !== 'string' || !raw.id.trim()) return null;
  if (typeof raw.content !== 'string' || !raw.content.trim()) return null;

  const category = sanitizeCategoryId(raw.category);
  const date =
    typeof raw.date === 'string' && DATE_KEY_PATTERN.test(raw.date)
      ? raw.date
      : getLocalDateString();

  const satisfaction =
    typeof raw.satisfaction === 'number' &&
    Number.isFinite(raw.satisfaction) &&
    raw.satisfaction >= 1 &&
    raw.satisfaction <= 5
      ? raw.satisfaction
      : null;

  return {
    id: raw.id,
    date,
    createdAt:
      typeof raw.createdAt === 'string' && raw.createdAt
        ? raw.createdAt
        : new Date().toISOString(),
    category,
    content: raw.content.trim(),
    reasonPreset:
      typeof raw.reasonPreset === 'string' && raw.reasonPreset
        ? raw.reasonPreset
        : null,
    reasonText:
      typeof raw.reasonText === 'string' ? raw.reasonText.trim() : '',
    satisfaction,
    memo: typeof raw.memo === 'string' ? raw.memo.trim() : '',
    reflectedReason:
      typeof raw.reflectedReason === 'string' && raw.reflectedReason.trim()
        ? raw.reflectedReason.trim()
        : null,
  };
}

/**
 * デイリー・ウィークリーのレビューマップを安全に検証・整形する
 * __proto__ 等の危険なキーを除外し、memorableEntryId と updatedAt の型を確認します。
 */
function sanitizeReviewsMap(rawMap) {
  const clean = {};
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) {
    return clean;
  }

  for (const key of Object.keys(rawMap)) {
    if (DANGEROUS_KEYS.has(key) || !DATE_KEY_PATTERN.test(key)) continue;

    const item = rawMap[key];
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;

    const memorableEntryId =
      item.memorableEntryId === null || typeof item.memorableEntryId === 'string'
        ? item.memorableEntryId
        : null;

    const entry = { memorableEntryId };
    if (typeof item.updatedAt === 'string' && item.updatedAt.trim()) {
      entry.updatedAt = item.updatedAt.trim();
    }

    clean[key] = entry;
  }

  return clean;
}

/**
 * updatedAt（ISO文字列）を比較して新しい方を採用するレビューマップマージ関数
 * updatedAt が欠損している場合は安全側として既存（current）データを優先します。
 */
function mergeReviewsMap(currentMap, incomingMap) {
  const safeCurrent = sanitizeReviewsMap(currentMap);
  const safeIncoming = sanitizeReviewsMap(incomingMap);
  const merged = { ...safeCurrent };

  for (const key of Object.keys(safeIncoming)) {
    const incomingItem = safeIncoming[key];
    const currentItem = merged[key];

    if (!currentItem) {
      merged[key] = incomingItem;
      continue;
    }

    const curTime = currentItem.updatedAt
      ? Date.parse(currentItem.updatedAt)
      : Number.NaN;
    const incTime = incomingItem.updatedAt
      ? Date.parse(incomingItem.updatedAt)
      : Number.NaN;

    // 両方とも有効な日時を持ち、バックアップ側の方が新しい場合のみ更新
    // （片方または両方に updatedAt が欠損している場合は既存データを優先）
    if (Number.isFinite(curTime) && Number.isFinite(incTime) && incTime > curTime) {
      merged[key] = incomingItem;
    }
  }

  return merged;
}

/**
 * ブラウザー内の localStorage から記録一覧を安全に読み込む
 */
export function loadChoices() {
  try {
    const rawJson = window.localStorage.getItem(STORAGE_KEY);
    if (!rawJson) return [];

    const parsed = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return [];

    return parsed.map(sanitizeEntry).filter(Boolean);
  } catch {
    return [];
  }
}

/**
 * ブラウザー内の localStorage へ記録一覧を安全に保存する
 */
export function saveChoices(entries) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    return { ok: true };
  } catch (error) {
    return { ok: false, error };
  }
}

/**
 * フォームの入力値から新しい記録データを作成する
 * date は省略時に今日となり、指定された場合は「今日」または「昨日」のみ安全に受け付けます。
 */
export function createChoiceEntry({
  category,
  content,
  date = null,
  reasonPreset = null,
  reasonText = '',
  satisfaction = null,
  memo = '',
}) {
  const now = new Date();
  const todayStr = getLocalDateString(now);
  const yesterdayStr = getYesterdayDateString(todayStr);
  const resolvedDate =
    date === yesterdayStr || date === todayStr ? date : todayStr;
  const randomSuffix = Math.random().toString(36).slice(2, 7);

  return {
    id: `cl_${now.getTime()}_${randomSuffix}`,
    date: resolvedDate,
    createdAt: now.toISOString(),
    category: sanitizeCategoryId(category),
    content: content.trim(),
    reasonPreset: reasonPreset || null,
    reasonText: reasonText ? reasonText.trim() : '',
    satisfaction: satisfaction || null,
    memo: memo ? memo.trim() : '',
    reflectedReason: null,
  };
}

/**
 * 日付ごとのデイリーレビュー回答（印象に残った選択など）を安全に読み込む
 */
export function loadDailyReviews() {
  try {
    const rawJson = window.localStorage.getItem(DAILY_REVIEWS_KEY);
    if (!rawJson) return {};

    return sanitizeReviewsMap(JSON.parse(rawJson));
  } catch {
    return {};
  }
}

/**
 * 日付ごとのデイリーレビュー回答を安全に保存する
 */
export function saveDailyReviews(reviewsMap) {
  try {
    window.localStorage.setItem(DAILY_REVIEWS_KEY, JSON.stringify(reviewsMap));
    return { ok: true };
  } catch (error) {
    return { ok: false, error };
  }
}

/**
 * 週ごと（月曜日の日付キー）のウィークリーレビュー回答を安全に読み込む
 */
export function loadWeeklyReviews() {
  try {
    const rawJson = window.localStorage.getItem(WEEKLY_REVIEWS_KEY);
    if (!rawJson) return {};

    return sanitizeReviewsMap(JSON.parse(rawJson));
  } catch {
    return {};
  }
}

/**
 * 週ごとのウィークリーレビュー回答を安全に保存する
 */
export function saveWeeklyReviews(reviewsMap) {
  try {
    window.localStorage.setItem(WEEKLY_REVIEWS_KEY, JSON.stringify(reviewsMap));
    return { ok: true };
  } catch (error) {
    return { ok: false, error };
  }
}

/**
 * 書き出し用のバックアップデータ（JSONオブジェクト）を作成する
 */
export function createBackupPayload({ entries, dailyReviews, weeklyReviews }) {
  return {
    app: 'Choice Log',
    version: 1,
    exportedAt: new Date().toISOString(),
    entries,
    dailyReviews,
    weeklyReviews,
  };
}

/**
 * ISO日時文字列を数値タイムスタンプとして安全に比較する（タイムゾーン表記差にも対応）
 */
export function compareIsoTimestamps(isoA, isoB) {
  if (isoA === isoB) return 0;
  const timeA = typeof isoA === 'string' ? Date.parse(isoA) : Number.NaN;
  const timeB = typeof isoB === 'string' ? Date.parse(isoB) : Number.NaN;

  if (Number.isFinite(timeA) && Number.isFinite(timeB)) {
    if (timeA === timeB) return 0;
    return timeA < timeB ? -1 : 1;
  }

  const strA = typeof isoA === 'string' ? isoA : '';
  const strB = typeof isoB === 'string' ? isoB : '';
  if (strA === strB) return 0;
  return strA < strB ? -1 : 1;
}

/**
 * 読み込んだバックアップJSONテキストを検証・整形する
 */
export function parseBackupJson(jsonText) {
  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        ok: false,
        message: 'Choice Log のバックアップファイル形式ではありませんでした。',
      };
    }

    if (
      parsed.app !== undefined &&
      parsed.app !== 'Choice Log'
    ) {
      return {
        ok: false,
        message:
          '別アプリのバックアップファイルが選択されました。Choice Log のバックアップファイルをお選びください。',
      };
    }

    if (!Array.isArray(parsed.entries)) {
      return {
        ok: false,
        message: '記録データが見つかりませんでした。ファイルをご確認ください。',
      };
    }

    const sanitizedEntries = parsed.entries.map(sanitizeEntry).filter(Boolean);
    const skippedCount = parsed.entries.length - sanitizedEntries.length;

    if (parsed.entries.length > 0 && sanitizedEntries.length === 0) {
      return {
        ok: false,
        message:
          '有効な記録データを読み込めませんでした。ファイルが破損していないかご確認ください。',
      };
    }

    const sanitizedDaily = sanitizeReviewsMap(parsed.dailyReviews);
    const sanitizedWeekly = sanitizeReviewsMap(parsed.weeklyReviews);

    return {
      ok: true,
      data: {
        entries: sanitizedEntries,
        dailyReviews: sanitizedDaily,
        weeklyReviews: sanitizedWeekly,
        skippedCount,
      },
    };
  } catch {
    return {
      ok: false,
      message:
        'ファイルを読み込めませんでした。JSON形式のバックアップファイルをお選びください。',
    };
  }
}

/**
 * 記録一覧を「記録日（新しい順）→ 作成日時（新しい順）→ ID」で安定ソートするための比較関数
 * 翌日記録（昨日分）を追加・復元しても日付順が崩れないようにします。
 */
export function compareEntriesNewestFirst(a, b) {
  if (a.date !== b.date) {
    return a.date < b.date ? 1 : -1;
  }
  const cmp = compareIsoTimestamps(b.createdAt, a.createdAt);
  if (cmp !== 0) return cmp;
  if (a.id === b.id) return 0;
  return a.id < b.id ? 1 : -1;
}

/**
 * 現在の記録とバックアップを安全に統合（マージ）する
 * 同じIDの記録は重複させず、新しい順に並べ替えます。
 */
export function mergeBackupData(current, incoming) {
  const byId = new Map();
  for (const entry of current.entries) {
    byId.set(entry.id, entry);
  }

  let addedCount = 0;
  for (const entry of incoming.entries) {
    if (!byId.has(entry.id)) {
      addedCount += 1;
      byId.set(entry.id, entry);
    } else {
      // 既存に振り返りの気づきが無く、バックアップ側にある場合だけ補完
      const existing = byId.get(entry.id);
      if (!existing.reflectedReason && entry.reflectedReason) {
        byId.set(entry.id, {
          ...existing,
          reflectedReason: entry.reflectedReason,
        });
      }
    }
  }

  const mergedEntries = Array.from(byId.values()).sort(
    compareEntriesNewestFirst
  );

  const mergedDailyReviews = mergeReviewsMap(
    current.dailyReviews,
    incoming.dailyReviews
  );

  const mergedWeeklyReviews = mergeReviewsMap(
    current.weeklyReviews,
    incoming.weeklyReviews
  );

  return {
    entries: mergedEntries,
    dailyReviews: mergedDailyReviews,
    weeklyReviews: mergedWeeklyReviews,
    addedCount,
  };
}
