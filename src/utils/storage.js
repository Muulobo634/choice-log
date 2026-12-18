import { CATEGORY_MAP } from '../constants/choices.js';

const STORAGE_KEY = 'choice_log_v1_entries';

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
 * 1件の記録が正しい形かを検証・整形する安全チェック関数
 */
function sanitizeEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (typeof raw.id !== 'string' || !raw.id) return null;
  if (typeof raw.content !== 'string' || !raw.content.trim()) return null;

  const category = CATEGORY_MAP[raw.category] ? raw.category : 'learn';
  const date =
    typeof raw.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.date)
      ? raw.date
      : getLocalDateString();

  const satisfaction =
    typeof raw.satisfaction === 'number' &&
    raw.satisfaction >= 1 &&
    raw.satisfaction <= 5
      ? raw.satisfaction
      : null;

  return {
    id: raw.id,
    date,
    createdAt:
      typeof raw.createdAt === 'string'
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
      typeof raw.reflectedReason === 'string' ? raw.reflectedReason : null,
  };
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
 */
export function createChoiceEntry({
  category,
  content,
  reasonPreset = null,
  reasonText = '',
  satisfaction = null,
  memo = '',
}) {
  const now = new Date();
  const randomSuffix = Math.random().toString(36).slice(2, 7);

  return {
    id: `cl_${now.getTime()}_${randomSuffix}`,
    date: getLocalDateString(now),
    createdAt: now.toISOString(),
    category: CATEGORY_MAP[category] ? category : 'learn',
    content: content.trim(),
    reasonPreset: reasonPreset || null,
    reasonText: reasonText ? reasonText.trim() : '',
    satisfaction: satisfaction || null,
    memo: memo ? memo.trim() : '',
    reflectedReason: null,
  };
}

const DAILY_REVIEWS_KEY = 'choice_log_v1_daily_reviews';

/**
 * 日付ごとのデイリーレビュー回答（印象に残った選択など）を安全に読み込む
 */
export function loadDailyReviews() {
  try {
    const rawJson = window.localStorage.getItem(DAILY_REVIEWS_KEY);
    if (!rawJson) return {};

    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    return parsed;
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

const WEEKLY_REVIEWS_KEY = 'choice_log_v1_weekly_reviews';

/**
 * 週ごと（月曜日の日付キー）のウィークリーレビュー回答を安全に読み込む
 */
export function loadWeeklyReviews() {
  try {
    const rawJson = window.localStorage.getItem(WEEKLY_REVIEWS_KEY);
    if (!rawJson) return {};

    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    return parsed;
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

    if (!Array.isArray(parsed.entries)) {
      return {
        ok: false,
        message: '記録データが見つかりませんでした。ファイルをご確認ください。',
      };
    }

    const sanitizedEntries = parsed.entries.map(sanitizeEntry).filter(Boolean);
    const sanitizedDaily =
      parsed.dailyReviews &&
      typeof parsed.dailyReviews === 'object' &&
      !Array.isArray(parsed.dailyReviews)
        ? parsed.dailyReviews
        : {};
    const sanitizedWeekly =
      parsed.weeklyReviews &&
      typeof parsed.weeklyReviews === 'object' &&
      !Array.isArray(parsed.weeklyReviews)
        ? parsed.weeklyReviews
        : {};

    return {
      ok: true,
      data: {
        entries: sanitizedEntries,
        dailyReviews: sanitizedDaily,
        weeklyReviews: sanitizedWeekly,
      },
    };
  } catch {
    return {
      ok: false,
      message: 'ファイルを読み込めませんでした。JSON形式のバックアップファイルをお選びください。',
    };
  }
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

  const mergedEntries = Array.from(byId.values()).sort((a, b) =>
    a.createdAt < b.createdAt ? 1 : -1
  );

  const mergedDailyReviews = {
    ...incoming.dailyReviews,
    ...current.dailyReviews,
  };

  const mergedWeeklyReviews = {
    ...incoming.weeklyReviews,
    ...current.weeklyReviews,
  };

  return {
    entries: mergedEntries,
    dailyReviews: mergedDailyReviews,
    weeklyReviews: mergedWeeklyReviews,
    addedCount,
  };
}



