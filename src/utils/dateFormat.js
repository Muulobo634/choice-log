import { SATISFACTION_LEVELS } from '../constants/choices.js';

export const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

/**
 * YYYY-MM-DD を「12月19日（土）」形式に整形する
 */
export function formatJapaneseDate(dateStr) {
  if (typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [year, month, day] = dateStr.split('-').map(Number);
    const dateObj = new Date(year, month - 1, day);
    const weekday = WEEKDAYS[dateObj.getDay()] || '';
    return `${month}月${day}日（${weekday}）`;
  }
  const now = new Date();
  return `${now.getMonth() + 1}月${now.getDate()}日（${WEEKDAYS[now.getDay()]}）`;
}

/**
 * YYYY-MM-DD を「2026年12月19日（土）」形式に整形する
 */
export function formatDateHeading(dateStr) {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return dateStr || '';
  }
  const [year, month, day] = dateStr.split('-').map(Number);
  const dateObj = new Date(year, month - 1, day);
  const weekday = WEEKDAYS[dateObj.getDay()] || '';
  return `${year}年${month}月${day}日（${weekday}）`;
}

/**
 * YYYY-MM-DD を「12月19日」形式に整形する
 */
export function formatShortDate(dateStr) {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${Number(parts[1])}月${Number(parts[2])}日`;
}

/**
 * YYYY-MM-DD を「12/19」形式に整形する
 */
export function formatSlashDate(dateStr) {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${Number(parts[1])}/${Number(parts[2])}`;
}

/**
 * ISO文字列を「HH:MM」形式に整形する
 */
export function formatTime(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return `${String(date.getHours()).padStart(2, '0')}:${String(
    date.getMinutes()
  ).padStart(2, '0')}`;
}

/**
 * 記録カード用の時刻ラベルを返す
 * 記録日と作成日のローカル日付が異なる場合（翌日記録など）は、紛らわしい時刻の代わりに「翌日記録」を返します。
 */
export function formatEntryTimeLabel(entry) {
  if (!entry?.createdAt) return '';
  const created = new Date(entry.createdAt);
  if (Number.isNaN(created.getTime())) return '';

  const createdLocalDate = `${created.getFullYear()}-${String(
    created.getMonth() + 1
  ).padStart(2, '0')}-${String(created.getDate()).padStart(2, '0')}`;

  if (entry.date && createdLocalDate !== entry.date) {
    return '翌日記録';
  }
  return formatTime(entry.createdAt);
}

/**
 * 満足度（1〜5）に対応するラベルを返す
 */
export function getSatisfactionLabel(value) {
  const found = SATISFACTION_LEVELS.find((item) => item.value === value);
  return found ? found.label : '';
}
