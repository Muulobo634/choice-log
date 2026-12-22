import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FEEDBACK_MESSAGES, getCategoryInfo } from './constants/choices';
import { getCurrentConstellationPeriod } from './constants/constellations';
import {
  compareEntriesNewestFirst,
  createBackupPayload,
  createChoiceEntry,
  getLocalDateString,
  getYesterdayDateString,
  loadChoices,
  loadDailyReviews,
  loadWeeklyReviews,
  mergeBackupData,
  parseBackupJson,
  saveChoices,
  saveDailyReviews,
  saveWeeklyReviews,
} from './utils/storage';
import HomeHeader from './components/HomeHeader/HomeHeader';
import SkyScene from './components/SkyScene/SkyScene';
import TodayChoices from './components/TodayChoices/TodayChoices';
import DailyReview from './components/DailyReview/DailyReview';
import HistoryView from './components/HistoryView/HistoryView';
import BottomNav from './components/BottomNav/BottomNav';
import RecordSheet from './components/RecordSheet/RecordSheet';
import FeedbackToast from './components/FeedbackToast/FeedbackToast';
import './App.css';

/**
 * 指定された entryId を参照しているレビュー項目をすべて null にクリアする
 */
function clearEntryFromReviews(reviewsMap, entryId, updatedAt) {
  let changed = false;
  const nextMap = { ...reviewsMap };

  for (const key of Object.keys(nextMap)) {
    if (nextMap[key]?.memorableEntryId === entryId) {
      nextMap[key] = {
        ...nextMap[key],
        memorableEntryId: null,
        updatedAt,
      };
      changed = true;
    }
  }

  return { changed, nextMap };
}

export default function App() {
  const [entries, setEntries] = useState(() => loadChoices());
  const [dailyReviews, setDailyReviews] = useState(() => loadDailyReviews());
  const [weeklyReviews, setWeeklyReviews] = useState(() => loadWeeklyReviews());
  const [todayDate, setTodayDate] = useState(() => getLocalDateString());
  const [activeTab, setActiveTab] = useState('home');
  const [reviewInitialDate, setReviewInitialDate] = useState(null);
  const [reviewMountKey, setReviewMountKey] = useState(0);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [newlyAddedId, setNewlyAddedId] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [storageWarning, setStorageWarning] = useState(false);

  const feedbackTimerRef = useRef(null);
  const starAnimTimerRef = useRef(null);

  const todayEntries = useMemo(
    () => entries.filter((entry) => entry.date === todayDate),
    [entries, todayDate]
  );
  const pastCount = useMemo(
    () => entries.length - todayEntries.length,
    [entries.length, todayEntries.length]
  );
  const periodPastCount = useMemo(() => {
    const period = getCurrentConstellationPeriod(todayDate);
    return entries.filter(
      (entry) =>
        entry.date !== todayDate &&
        entry.date >= period.startDate &&
        entry.date <= period.endDate
    ).length;
  }, [entries, todayDate]);

  // PWA復帰時や別タブから戻った際に日付跨ぎを検知して自動更新する
  useEffect(() => {
    const syncTodayDate = () => {
      if (document.visibilityState === 'hidden') return;
      const latestDate = getLocalDateString();
      setTodayDate((prev) => (prev === latestDate ? prev : latestDate));
    };

    document.addEventListener('visibilitychange', syncTodayDate);
    window.addEventListener('focus', syncTodayDate);

    return () => {
      document.removeEventListener('visibilitychange', syncTodayDate);
      window.removeEventListener('focus', syncTodayDate);
    };
  }, []);

  // アプリを開きっぱなしで午前0時を過ぎた場合も自動で日付を切り替える（常時ポーリングなし）
  useEffect(() => {
    const now = new Date();
    const nextMidnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
      0,
      0,
      1,
      0
    );
    const delayMs = Math.max(1000, nextMidnight.getTime() - now.getTime());
    const timerId = setTimeout(() => {
      const latestDate = getLocalDateString();
      setTodayDate((prev) => (prev === latestDate ? prev : latestDate));
    }, delayMs);

    return () => clearTimeout(timerId);
  }, [todayDate]);

  // ブラウザーによる自動データ整理を防ぐためストレージ永続化を安全にリクエストする
  useEffect(() => {
    try {
      if (navigator.storage && typeof navigator.storage.persist === 'function') {
        navigator.storage.persist().catch(() => {});
      }
    } catch {
      // 未対応ブラウザーや制限環境では何もしない
    }
  }, []);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
      if (starAnimTimerRef.current) clearTimeout(starAnimTimerRef.current);
    };
  }, []);

  const showGentleFeedback = useCallback((message, color = '#98D2B8') => {
    setFeedback({ message, color });
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = setTimeout(() => {
      setFeedback(null);
    }, 3400);
  }, []);

  const handleChangeTab = useCallback((nextTab) => {
    if (nextTab === 'review') {
      setReviewInitialDate(null);
    }
    setActiveTab(nextTab);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleOpenDayReview = useCallback((dateStr) => {
    setReviewInitialDate(dateStr);
    setReviewMountKey((prev) => prev + 1);
    setActiveTab('review');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleOpenNewRecord = useCallback(() => {
    setEditingEntry(null);
    setIsSheetOpen(true);
  }, []);

  const handleStartEditEntry = useCallback((entry) => {
    setEditingEntry(entry);
    setIsSheetOpen(true);
  }, []);

  const handleCloseSheet = useCallback(() => {
    setIsSheetOpen(false);
    setEditingEntry(null);
  }, []);

  const handleSaveChoice = (formValues) => {
    // 既存記録の編集モード（ID・日付・作成日時・振り返りの気づきはそのまま保持）
    if (editingEntry) {
      const updatedEntries = entries.map((entry) =>
        entry.id === editingEntry.id
          ? {
              ...entry,
              category: formValues.category,
              content: formValues.content,
              reasonPreset: formValues.reasonPreset || null,
              reasonText: formValues.reasonText || '',
              satisfaction: formValues.satisfaction || null,
              memo: formValues.memo || '',
            }
          : entry
      );

      setEntries(updatedEntries);
      const result = saveChoices(updatedEntries);
      setStorageWarning(!result.ok);
      setIsSheetOpen(false);
      setEditingEntry(null);

      const categoryInfo = getCategoryInfo(formValues.category);
      showGentleFeedback('選択の記録を更新しました。', categoryInfo.color);
      return;
    }

    // 新規記録モード
    const latestDate = getLocalDateString();
    setTodayDate((prev) => (prev === latestDate ? prev : latestDate));
    const yesterdayDate = getYesterdayDateString(latestDate);
    const targetDate =
      formValues.dayOffset === 'yesterday' ? yesterdayDate : latestDate;

    const newEntry = createChoiceEntry({
      ...formValues,
      date: targetDate,
    });
    const updatedEntries = [newEntry, ...entries].sort(
      compareEntriesNewestFirst
    );

    setEntries(updatedEntries);
    const result = saveChoices(updatedEntries);
    setStorageWarning(!result.ok);
    setIsSheetOpen(false);
    setEditingEntry(null);

    const categoryInfo = getCategoryInfo(newEntry.category);
    const isYesterdayEntry = newEntry.date !== latestDate;

    if (isYesterdayEntry) {
      const currentPeriod = getCurrentConstellationPeriod(latestDate);
      const isInCurrentSky =
        newEntry.date >= currentPeriod.startDate &&
        newEntry.date <= currentPeriod.endDate;

      if (isInCurrentSky) {
        setActiveTab('home');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setNewlyAddedId(newEntry.id);
        if (starAnimTimerRef.current) clearTimeout(starAnimTimerRef.current);
        starAnimTimerRef.current = setTimeout(() => {
          setNewlyAddedId(null);
        }, 2400);
        showGentleFeedback(
          '昨日の選択を夜空の星に残しました（「履歴」からも見返せます）。',
          categoryInfo.color
        );
      } else {
        showGentleFeedback(
          '昨日の選択を前の星座期間の記録として保存しました（「履歴」から見返せます）。',
          categoryInfo.color
        );
      }
      return;
    }

    setActiveTab('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    setNewlyAddedId(newEntry.id);
    if (starAnimTimerRef.current) clearTimeout(starAnimTimerRef.current);
    starAnimTimerRef.current = setTimeout(() => {
      setNewlyAddedId(null);
    }, 2400);

    const messageIndex = updatedEntries.length % FEEDBACK_MESSAGES.length;
    showGentleFeedback(FEEDBACK_MESSAGES[messageIndex], categoryInfo.color);
  };

  const handleDeleteEntry = (entryId) => {
    const updatedEntries = entries.filter((entry) => entry.id !== entryId);
    setEntries(updatedEntries);
    const entriesResult = saveChoices(updatedEntries);

    const nowIso = new Date().toISOString();
    const dailyCleared = clearEntryFromReviews(dailyReviews, entryId, nowIso);
    const weeklyCleared = clearEntryFromReviews(weeklyReviews, entryId, nowIso);

    let dailyOk = true;
    let weeklyOk = true;

    if (dailyCleared.changed) {
      setDailyReviews(dailyCleared.nextMap);
      dailyOk = saveDailyReviews(dailyCleared.nextMap).ok;
    }

    if (weeklyCleared.changed) {
      setWeeklyReviews(weeklyCleared.nextMap);
      weeklyOk = saveWeeklyReviews(weeklyCleared.nextMap).ok;
    }

    setStorageWarning(!(entriesResult.ok && dailyOk && weeklyOk));
  };

  const handleSelectMemorable = (dateKey, entryId) => {
    const targetDate = dateKey || todayDate;
    const updatedReviews = {
      ...dailyReviews,
      [targetDate]: {
        memorableEntryId: entryId,
        updatedAt: new Date().toISOString(),
      },
    };
    setDailyReviews(updatedReviews);
    const result = saveDailyReviews(updatedReviews);
    setStorageWarning(!result.ok);

    if (entryId) {
      showGentleFeedback(
        targetDate === todayDate
          ? '今日の印象に残った選択をそっと残しました。'
          : 'この日の印象に残った選択をそっと残しました。',
        '#E8C382'
      );
    }
  };

  const handleSelectWeeklyMemorable = (weekKey, entryId) => {
    const updatedWeekly = {
      ...weeklyReviews,
      [weekKey]: {
        memorableEntryId: entryId,
        updatedAt: new Date().toISOString(),
      },
    };
    setWeeklyReviews(updatedWeekly);
    const result = saveWeeklyReviews(updatedWeekly);
    setStorageWarning(!result.ok);

    if (entryId) {
      showGentleFeedback('この週のハイライトとして星を残しました。', '#E8C382');
    }
  };

  const handleUpdateReflectedReason = (entryId, reflectedReason) => {
    const updatedEntries = entries.map((entry) =>
      entry.id === entryId ? { ...entry, reflectedReason } : entry
    );
    setEntries(updatedEntries);
    const result = saveChoices(updatedEntries);
    setStorageWarning(!result.ok);

    if (reflectedReason) {
      showGentleFeedback('振り返りの気づきを保存しました。', '#98D2B8');
    }
  };

  const handleExportBackup = () => {
    try {
      const payload = createBackupPayload({
        entries,
        dailyReviews,
        weeklyReviews,
      });
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `choice-log-backup-${todayDate}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      // iOS Safari でのダウンロード開始前に Blob URL が解放されるのを防ぐため遅延解放する
      setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 1000);

      showGentleFeedback('バックアップファイルを保存しました。', '#98D2B8');
      return {
        ok: true,
        message: `choice-log-backup-${todayDate}.json（${entries.length}件の記録）を保存しました。`,
      };
    } catch {
      return {
        ok: false,
        message: 'バックアップの作成に失敗しました。もう一度お試しください。',
      };
    }
  };

  const handleImportBackup = (jsonText) => {
    const parsed = parseBackupJson(jsonText);
    if (!parsed.ok) {
      return parsed;
    }

    const merged = mergeBackupData(
      { entries, dailyReviews, weeklyReviews },
      parsed.data
    );

    const r1 = saveChoices(merged.entries);
    const r2 = saveDailyReviews(merged.dailyReviews);
    const r3 = saveWeeklyReviews(merged.weeklyReviews);
    const allSaved = r1.ok && r2.ok && r3.ok;
    setStorageWarning(!allSaved);

    if (!allSaved) {
      return {
        ok: false,
        message:
          '端末の保存容量不足またはブラウザーの制限により、復元データを保存できませんでした。',
      };
    }

    setEntries(merged.entries);
    setDailyReviews(merged.dailyReviews);
    setWeeklyReviews(merged.weeklyReviews);

    const skippedNote =
      parsed.data.skippedCount > 0
        ? `（形式が不正な${parsed.data.skippedCount}件は安全のためスキップしました）`
        : '';

    const message =
      merged.addedCount > 0
        ? `新しく ${merged.addedCount}件の記録を復元し、合計 ${merged.entries.length}件になりました。${skippedNote}`
        : `バックアップを読み込みました（すべての記録はすでに保存済みです・合計 ${merged.entries.length}件）。${skippedNote}`;

    showGentleFeedback(
      merged.addedCount > 0
        ? `${merged.addedCount}件の星を夜空へ復元しました。`
        : 'バックアップの確認が完了しました。',
      '#E8C382'
    );

    return { ok: true, message };
  };

  return (
    <div className="app-shell" id="app-shell">
      <FeedbackToast feedback={feedback} />

      <BottomNav activeTab={activeTab} onChangeTab={handleChangeTab} />

      {storageWarning && (
        <p className="storage-warning" id="storage-warning" role="alert">
          ブラウザーの設定（プライベートモードや容量上限等）により、端末への保存が制限されている可能性があります。
        </p>
      )}

      {activeTab === 'home' && (
        <>
          <HomeHeader
            todayDate={todayDate}
            totalStars={entries.length}
            todayCount={todayEntries.length}
          />
          <main className="app-main app-main--with-cta" id="app-main">
            <SkyScene
              entries={entries}
              todayDate={todayDate}
              newlyAddedId={newlyAddedId}
            />

            <TodayChoices
              todayEntries={todayEntries}
              pastCount={pastCount}
              periodPastCount={periodPastCount}
              onEditEntry={handleStartEditEntry}
              onDeleteEntry={handleDeleteEntry}
              onOpenRecordSheet={handleOpenNewRecord}
            />
          </main>

          <div className="bottom-action-bar" id="bottom-action-bar">
            <button
              type="button"
              id="open-record-sheet-btn"
              className="primary-record-btn"
              onClick={handleOpenNewRecord}
            >
              <span className="primary-record-btn__icon" aria-hidden="true">
                ✦
              </span>
              <span>選択を星に残す</span>
            </button>
          </div>
        </>
      )}

      {activeTab === 'review' && (
        <main className="app-main" id="app-main">
          <DailyReview
            key={reviewMountKey}
            todayDate={todayDate}
            initialDate={reviewInitialDate || todayDate}
            entries={entries}
            dailyReviews={dailyReviews}
            weeklyReviews={weeklyReviews}
            onSelectMemorable={handleSelectMemorable}
            onSelectWeeklyMemorable={handleSelectWeeklyMemorable}
            onUpdateReflectedReason={handleUpdateReflectedReason}
            onOpenRecordSheet={handleOpenNewRecord}
          />
        </main>
      )}

      {activeTab === 'history' && (
        <main className="app-main" id="app-main">
          <HistoryView
            todayDate={todayDate}
            entries={entries}
            dailyReviews={dailyReviews}
            weeklyReviews={weeklyReviews}
            onEditEntry={handleStartEditEntry}
            onDeleteEntry={handleDeleteEntry}
            onOpenDayReview={handleOpenDayReview}
            onOpenRecordSheet={handleOpenNewRecord}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
          />
        </main>
      )}

      <RecordSheet
        isOpen={isSheetOpen}
        todayDate={todayDate}
        editingEntry={editingEntry}
        onClose={handleCloseSheet}
        onSave={handleSaveChoice}
      />
    </div>
  );
}
