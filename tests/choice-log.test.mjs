import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

import { getCategoryInfo } from '../src/constants/choices.js';
import { getCurrentConstellationPeriod } from '../src/constants/constellations.js';
import {
  formatDateHeading,
  formatEntryTimeLabel,
  formatJapaneseDate,
  formatShortDate,
  formatSlashDate,
  formatTime,
  getSatisfactionLabel,
} from '../src/utils/dateFormat.js';
import {
  generateDailyReview,
  generateWeeklyReview,
  getAvailableDailyDates,
  getAvailableWeekKeys,
} from '../src/utils/reviewGenerator.js';
import {
  compareEntriesNewestFirst,
  compareIsoTimestamps,
  createChoiceEntry,
  getLocalDateString,
  getYesterdayDateString,
  mergeBackupData,
  parseBackupJson,
} from '../src/utils/storage.js';

test('getCategoryInfo preserves unknown category id with safe fallback label', () => {
  const known = getCategoryInfo('work');
  assert.equal(known.label, '仕事');

  const unknown = getCategoryInfo('future_cat');
  assert.equal(unknown.id, 'future_cat');
  assert.equal(unknown.label, 'その他');

  const proto = getCategoryInfo('__proto__');
  assert.equal(proto.label, 'その他');
});

test('parseBackupJson rejects non-Choice-Log files, dangerous keys, and all-corrupt payloads', () => {
  const wrongApp = parseBackupJson(
    JSON.stringify({ app: 'Other App', entries: [] })
  );
  assert.equal(wrongApp.ok, false);

  const allCorrupt = parseBackupJson(
    JSON.stringify({ app: 'Choice Log', entries: [{ bad: true }] })
  );
  assert.equal(allCorrupt.ok, false);

  const mixedJson = `{
    "app": "Choice Log",
    "entries": [
      { "id": "ok-1", "date": "2026-12-18", "createdAt": "2026-12-18T10:00:00Z", "category": "health", "content": "ストレッチ" },
      { "id": "", "content": "invalid" }
    ],
    "dailyReviews": {
      "__proto__": { "memorableEntryId": "evil" },
      "2026-12-18": { "memorableEntryId": "ok-1", "updatedAt": "2026-12-18T11:00:00Z" }
    },
    "weeklyReviews": {
      "constructor": { "memorableEntryId": "evil" },
      "2026-12-14": { "memorableEntryId": "ok-1", "updatedAt": "2026-12-18T12:00:00Z" }
    }
  }`;
  const parsed = parseBackupJson(mixedJson);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.data.entries.length, 1);
  assert.equal(parsed.data.entries[0].category, 'health');
  assert.equal(parsed.data.skippedCount, 1);
  assert.equal(
    Object.prototype.hasOwnProperty.call(parsed.data.dailyReviews, '__proto__'),
    false
  );
  assert.equal(
    Object.prototype.hasOwnProperty.call(
      parsed.data.weeklyReviews,
      'constructor'
    ),
    false
  );
});

test('mergeBackupData compares timestamps across timezones and merges reviews by updatedAt', () => {
  assert.equal(
    compareIsoTimestamps('2026-12-18T10:00:00Z', '2026-12-18T19:00:00+09:00'),
    0
  );

  const current = {
    entries: [
      {
        id: 'e1',
        date: '2026-12-18',
        createdAt: '2026-12-18T19:30:00+09:00', // 10:30Z
        category: 'learn',
        content: '読書',
        reflectedReason: null,
      },
    ],
    dailyReviews: {
      '2026-12-18': {
        memorableEntryId: 'e1',
        updatedAt: '2026-12-18T10:00:00Z',
      },
      '2026-12-17': {
        memorableEntryId: 'keep-local',
      },
    },
    weeklyReviews: {},
  };

  const incoming = {
    entries: [
      {
        id: 'e2',
        date: '2026-12-18',
        createdAt: '2026-12-18T11:00:00Z', // newer than 10:30Z despite string order
        category: 'work',
        content: '整理',
        reflectedReason: null,
      },
      {
        id: 'e1',
        date: '2026-12-18',
        createdAt: '2026-12-18T19:30:00+09:00',
        category: 'learn',
        content: '読書',
        reflectedReason: '気分転換したかった',
      },
    ],
    dailyReviews: {
      '2026-12-18': {
        memorableEntryId: 'e2',
        updatedAt: '2026-12-18T12:00:00Z',
      },
      '2026-12-17': {
        memorableEntryId: 'should-not-overwrite-missing-ts',
        updatedAt: '2026-12-18T12:00:00Z',
      },
    },
    weeklyReviews: {},
  };

  const merged = mergeBackupData(current, incoming);
  assert.equal(merged.addedCount, 1);
  assert.equal(merged.entries[0].id, 'e2');
  assert.equal(merged.entries[1].id, 'e1');
  assert.equal(merged.entries[1].reflectedReason, '気分転換したかった');
  assert.equal(merged.dailyReviews['2026-12-18'].memorableEntryId, 'e2');
  assert.equal(
    merged.dailyReviews['2026-12-17'].memorableEntryId,
    'keep-local'
  );
});

test('reviewGenerator includes unknown categories cleanly so totals always match', () => {
  const entries = [
    { id: '1', date: '2026-12-18', category: 'health', content: 'ヨガ' },
    { id: '2', date: '2026-12-18', category: 'health', content: '散歩' },
    { id: '3', date: '2026-12-18', category: 'custom_x', content: '瞑想' },
  ];

  const daily = generateDailyReview(entries);
  const dailySum = daily.categorySummary.reduce((acc, c) => acc + c.count, 0);
  assert.equal(daily.totalCount, 3);
  assert.equal(dailySum, 3);
  assert.equal(daily.categorySummary.some((c) => c.id === 'other'), true);

  const weekly = generateWeeklyReview(entries, {}, '2026-12-18');
  const weeklySum = weekly.categorySummary.reduce((acc, c) => acc + c.count, 0);
  assert.equal(weekly.totalCount, 3);
  assert.equal(weeklySum, 3);
  assert.equal(weekly.detail.startsWith('を中心に'), false);

  // Known-only entries should NOT render an extra 'other' row
  const knownOnly = generateDailyReview([
    { id: '4', date: '2026-12-18', category: 'work', content: '会議' },
  ]);
  assert.equal(knownOnly.categorySummary.some((c) => c.id === 'other'), false);
});

test('dateFormat and constellation period utilities format accurately', () => {
  assert.equal(formatJapaneseDate('2026-12-18'), '12月18日（金）');
  assert.equal(formatDateHeading('2026-12-18'), '2026年12月18日（金）');
  assert.equal(formatShortDate('2026-12-18'), '12月18日');
  assert.equal(formatSlashDate('2026-12-18'), '12/18');
  assert.equal(formatTime('invalid'), '');
  assert.equal(getSatisfactionLabel(5), 'とても満たされた');

  const period = getCurrentConstellationPeriod('2026-12-18');
  assert.equal(period.constellation.name, 'オリオン座');
  assert.equal(period.startDate, '2026-12-16');
  assert.equal(period.endDate, '2026-12-31');
});

test('Service Worker isCacheableResponse blocks SPA HTML fallback for non-HTML assets', () => {
  const swPath = path.resolve('public/sw.js');
  const code = fs.readFileSync(swPath, 'utf8');
  const sandbox = {
    self: {
      addEventListener() {},
      location: { origin: 'https://choice-log.netlify.app' },
    },
    caches: {},
    URL,
  };
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);

  const mkReq = (p, mode = 'cors', destination = '') => ({
    url: 'https://choice-log.netlify.app' + p,
    mode,
    destination,
  });
  const mkRes = (ct, status = 200, type = 'basic') => ({
    ok: status >= 200 && status < 300,
    status,
    type,
    headers: { get: (k) => (k.toLowerCase() === 'content-type' ? ct : null) },
  });

  assert.equal(
    sandbox.isCacheableResponse(
      mkReq('/', 'navigate', 'document'),
      mkRes('text/html; charset=utf-8')
    ),
    true
  );
  assert.equal(
    sandbox.isCacheableResponse(
      mkReq('/assets/old.js', 'cors', 'script'),
      mkRes('text/html; charset=utf-8')
    ),
    false
  );
  assert.equal(
    sandbox.isCacheableResponse(
      mkReq('/bisei-night-sky.webp', 'cors', 'image'),
      mkRes('image/webp')
    ),
    true
  );
  assert.equal(
    sandbox.isCacheableResponse(
      mkReq('/missing.png', 'cors', 'image'),
      mkRes('text/html')
    ),
    false
  );
});

test('yesterday logging handles month/year/leap boundaries, validates allowed dates, and sorts cleanly', () => {
  assert.equal(getYesterdayDateString('2026-12-21'), '2026-12-20');
  assert.equal(getYesterdayDateString('2026-01-01'), '2025-12-31');
  assert.equal(getYesterdayDateString('2026-03-01'), '2026-02-28');
  assert.equal(getYesterdayDateString('2028-03-01'), '2028-02-29');

  const todayStr = getLocalDateString();
  const yesterdayStr = getYesterdayDateString(todayStr);

  const yEntry = createChoiceEntry({
    category: 'play',
    content: '昨日夜の散歩',
    date: yesterdayStr,
  });
  assert.equal(yEntry.date, yesterdayStr);
  assert.equal(formatEntryTimeLabel(yEntry), '翌日記録');

  // 2日前や不正な日付は安全に今日へフォールバックする
  const blockedEntry = createChoiceEntry({
    category: 'learn',
    content: '不正な過去日テスト',
    date: '2020-01-01',
  });
  assert.equal(blockedEntry.date, todayStr);

  const sorted = [yEntry, blockedEntry].sort(compareEntriesNewestFirst);
  assert.equal(sorted[0].date, todayStr);
  assert.equal(sorted[1].date, yesterdayStr);
});

test('all-days and all-weeks review navigation includes every recorded date/week and formats past phrasing naturally', () => {
  const entries = [
    { id: 'a', date: '2026-11-10', category: 'learn', content: '先月の学習' },
    { id: 'b', date: '2026-12-10', category: 'create', content: '先週の制作' },
    { id: 'c', date: '2026-12-22', category: 'work', content: '今日の仕事' },
  ];

  const dates = getAvailableDailyDates(entries, '2026-12-22');
  assert.deepEqual(dates, [
    '2026-11-10',
    '2026-12-10',
    '2026-12-21',
    '2026-12-22',
  ]);

  const weeks = getAvailableWeekKeys(entries, '2026-12-22');
  assert.deepEqual(weeks, ['2026-11-09', '2026-12-07', '2026-12-14', '2026-12-21']);

  const pastDaily = generateDailyReview([entries[0]], { isToday: false });
  assert.equal(pastDaily.headline.startsWith('この日は'), true);

  const pastWeekly = generateWeeklyReview(entries, {}, '2026-11-09', {
    isCurrentWeek: false,
    actualTodayDate: '2026-12-22',
  });
  assert.equal(pastWeekly.totalCount, 1);
  assert.equal(pastWeekly.headline.startsWith('この週は'), true);
  assert.equal(
    pastWeekly.daysSummary.some((d) => d.isToday),
    false
  );
});
