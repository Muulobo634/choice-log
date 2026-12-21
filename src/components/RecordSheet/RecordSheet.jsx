import { useEffect, useRef, useState } from 'react';
import {
  CATEGORIES,
  getCategoryInfo,
  REASON_PRESETS,
  SATISFACTION_LEVELS,
} from '../../constants/choices';
import { formatShortDate, formatSlashDate } from '../../utils/dateFormat';
import { getYesterdayDateString } from '../../utils/storage';
import './RecordSheet.css';

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

const CONTENT_MAX = 80;
const REASON_TEXT_MAX = 60;
const MEMO_MAX = 240;

function RecordSheetDialog({ todayDate, editingEntry, onClose, onSave }) {
  const isEditMode = Boolean(editingEntry);

  const [dayOffset, setDayOffset] = useState('today');
  const [category, setCategory] = useState(
    () => editingEntry?.category || 'learn'
  );
  const [content, setContent] = useState(() => editingEntry?.content || '');
  const [reasonPreset, setReasonPreset] = useState(
    () => editingEntry?.reasonPreset || null
  );
  const [reasonText, setReasonText] = useState(
    () => editingEntry?.reasonText || ''
  );
  const [satisfaction, setSatisfaction] = useState(
    () => editingEntry?.satisfaction ?? null
  );
  const [memo, setMemo] = useState(() => editingEntry?.memo || '');
  const [showOptional, setShowOptional] = useState(() =>
    Boolean(
      editingEntry &&
        (editingEntry.reasonPreset ||
          editingEntry.reasonText ||
          editingEntry.satisfaction ||
          editingEntry.memo)
    )
  );

  const dialogRef = useRef(null);
  const yesterdayDate = getYesterdayDateString(todayDate);

  // 背面スクロール抑止・Escape閉じ・フォーカストラップ・閉じた際のフォーカス復元
  useEffect(() => {
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // モバイルで勝手にキーボードが立ち上がらないよう、ダイアログ本体へ静かにフォーカスを移す
    dialogRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll(
          FOCUSABLE_SELECTOR
        );
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (event.shiftKey) {
          if (
            document.activeElement === first ||
            document.activeElement === dialogRef.current
          ) {
            event.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      if (previousFocus && document.contains(previousFocus)) {
        previousFocus.focus();
      }
    };
  }, [onClose]);

  const activeCategory = getCategoryInfo(category);
  const canSubmit = Boolean(category && content.trim().length > 0);
  const optionalCount = [
    reasonPreset || reasonText.trim(),
    satisfaction,
    memo.trim(),
  ].filter(Boolean).length;

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!canSubmit) return;

    onSave({
      dayOffset,
      category,
      content: content.trim(),
      reasonPreset,
      reasonText: reasonText.trim(),
      satisfaction,
      memo: memo.trim(),
    });
  };

  const handleBackdropClick = (event) => {
    if (event.target === event.currentTarget) {
      onClose();
    }
  };

  return (
    <div
      className="record-sheet-backdrop"
      id="record-sheet-backdrop"
      onClick={handleBackdropClick}
    >
      <div
        ref={dialogRef}
        className="record-sheet"
        id="record-sheet-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="record-sheet-title"
        tabIndex={-1}
      >
        <div className="record-sheet__handle" aria-hidden="true" />

        <div className="record-sheet__top-bar">
          <div>
            <h2 className="record-sheet__title" id="record-sheet-title">
              {isEditMode ? '記録を編集する' : '選択を星に残す'}
            </h2>
            <p className="record-sheet__subtitle">
              {isEditMode
                ? `${formatShortDate(editingEntry.date)}の記録を編集中`
                : 'カテゴリーとひとことだけで記録できます'}
            </p>
          </div>
          <button
            type="button"
            id="close-record-sheet-btn"
            className="record-sheet__close-btn"
            onClick={onClose}
            aria-label="入力シートを閉じる"
          >
            閉じる
          </button>
        </div>

        <form
          className="record-sheet__form"
          id="record-choice-form"
          onSubmit={handleSubmit}
        >
          <div className="record-sheet__scroll-area">
            {/* 新規記録時のみ表示する控えめな「今日 / 昨日」切替（デフォルトは常に今日） */}
            {!isEditMode && (
              <div className="record-date-row">
                <span className="record-date-row__label">記録する日</span>
                <div
                  className="record-date-switch"
                  role="group"
                  aria-label="記録する日の切り替え"
                >
                  <button
                    type="button"
                    id="record-date-today"
                    className={
                      dayOffset === 'today'
                        ? 'record-date-switch__btn record-date-switch__btn--active'
                        : 'record-date-switch__btn'
                    }
                    onClick={() => setDayOffset('today')}
                    aria-pressed={dayOffset === 'today'}
                  >
                    今日
                  </button>
                  <button
                    type="button"
                    id="record-date-yesterday"
                    className={
                      dayOffset === 'yesterday'
                        ? 'record-date-switch__btn record-date-switch__btn--active'
                        : 'record-date-switch__btn'
                    }
                    onClick={() => setDayOffset('yesterday')}
                    aria-pressed={dayOffset === 'yesterday'}
                  >
                    昨日（{formatSlashDate(yesterdayDate)}）
                  </button>
                </div>
              </div>
            )}

            {!isEditMode && dayOffset === 'yesterday' && (
              <p className="record-date-hint" id="record-yesterday-hint">
                {formatShortDate(yesterdayDate)}
                の選択として残します（保存後は「履歴」からいつでも見返せます）
              </p>
            )}

            {/* 必須1：カテゴリー選択（ワンタップ） */}
            <fieldset className="record-field">
              <legend className="record-field__label">
                カテゴリー <span className="record-field__req">必須</span>
              </legend>
              <div className="category-grid">
                {CATEGORIES.map((item) => {
                  const isSelected = category === item.id;
                  return (
                    <button
                      key={item.id}
                      id={`category-btn-${item.id}`}
                      type="button"
                      className={
                        isSelected
                          ? 'category-option category-option--selected'
                          : 'category-option'
                      }
                      style={{
                        '--cat-color': item.color,
                        '--cat-bg': item.softBg,
                      }}
                      onClick={() => setCategory(item.id)}
                      aria-pressed={isSelected}
                    >
                      <span className="category-option__top">
                        <span
                          className="category-option__dot"
                          style={{ backgroundColor: item.color }}
                          aria-hidden="true"
                        />
                        <span className="category-option__name">
                          {item.label}
                        </span>
                        {isSelected && (
                          <span
                            className="category-option__check"
                            aria-hidden="true"
                          >
                            ✓
                          </span>
                        )}
                      </span>
                      <span className="category-option__desc">
                        {item.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* 必須2：活動内容 */}
            <div className="record-field">
              <div className="record-field__label-row">
                <label
                  className="record-field__label"
                  htmlFor="choice-content-input"
                >
                  どんな選択をしましたか？{' '}
                  <span className="record-field__req">必須</span>
                </label>
                {content.length >= 60 && (
                  <span className="record-field__counter" aria-live="polite">
                    {content.length} / {CONTENT_MAX}
                  </span>
                )}
              </div>
              <input
                id="choice-content-input"
                type="text"
                className="record-input"
                value={content}
                onChange={(event) => setContent(event.target.value)}
                placeholder={activeCategory.placeholder}
                maxLength={CONTENT_MAX}
                autoComplete="off"
              />
            </div>

            {/* 任意項目の開閉トグル（初期状態では閉じておき、10秒入力を邪魔しない） */}
            <div className="optional-section">
              <button
                type="button"
                id="toggle-optional-fields-btn"
                className="optional-toggle"
                onClick={() => setShowOptional((prev) => !prev)}
                aria-expanded={showOptional}
              >
                <span>
                  {showOptional
                    ? '− 任意の項目を閉じる'
                    : '＋ 選んだ理由・満足度・メモも残す（任意）'}
                </span>
                {optionalCount > 0 && (
                  <span className="optional-toggle__badge">
                    {optionalCount}項目入力中
                  </span>
                )}
              </button>

              {showOptional && (
                <div
                  className="optional-fields"
                  id="optional-fields-container"
                >
                  {/* 任意1：選択した理由（チップ選択＋自由記述） */}
                  <div className="record-field">
                    <span className="record-field__label">
                      この行動を選んだ理由{' '}
                      <span className="record-field__opt">任意</span>
                    </span>
                    <div
                      className="reason-chips"
                      role="group"
                      aria-label="選んだ理由の選択肢"
                    >
                      {REASON_PRESETS.map((reason, idx) => {
                        const isSelected = reasonPreset === reason;
                        return (
                          <button
                            key={reason}
                            id={`reason-chip-${idx}`}
                            type="button"
                            className={
                              isSelected
                                ? 'reason-chip reason-chip--selected'
                                : 'reason-chip'
                            }
                            onClick={() =>
                              setReasonPreset((prev) =>
                                prev === reason ? null : reason
                              )
                            }
                            aria-pressed={isSelected}
                          >
                            {reason}
                          </button>
                        );
                      })}
                    </div>
                    <input
                      id="choice-reason-text-input"
                      type="text"
                      className="record-input record-input--compact"
                      value={reasonText}
                      onChange={(event) => setReasonText(event.target.value)}
                      placeholder={
                        reasonPreset === 'その他'
                          ? '理由を自分の言葉で書いてみましょう（空欄でもOK）'
                          : '自分の言葉で理由を添える場合（任意）'
                      }
                      maxLength={REASON_TEXT_MAX}
                    />
                  </div>

                  {/* 任意2：満足度（5段階） */}
                  <div className="record-field">
                    <div className="record-field__label-row">
                      <span className="record-field__label">
                        満足度 <span className="record-field__opt">任意</span>
                      </span>
                      {satisfaction && (
                        <span className="satisfaction-current-label">
                          {
                            SATISFACTION_LEVELS.find(
                              (item) => item.value === satisfaction
                            )?.label
                          }
                        </span>
                      )}
                    </div>
                    <div
                      className="satisfaction-picker"
                      role="group"
                      aria-label="5段階の満足度"
                    >
                      {SATISFACTION_LEVELS.map((level) => {
                        const isFilled =
                          satisfaction !== null && level.value <= satisfaction;
                        const isExact = satisfaction === level.value;
                        return (
                          <button
                            key={level.value}
                            id={`satisfaction-btn-${level.value}`}
                            type="button"
                            className={[
                              'satisfaction-btn',
                              isFilled ? 'satisfaction-btn--filled' : '',
                              isExact ? 'satisfaction-btn--active' : '',
                            ]
                              .filter(Boolean)
                              .join(' ')}
                            onClick={() =>
                              setSatisfaction((prev) =>
                                prev === level.value ? null : level.value
                              )
                            }
                            aria-pressed={isExact}
                            aria-label={`${level.value}：${level.label}`}
                          >
                            <span
                              className="satisfaction-btn__star"
                              aria-hidden="true"
                            >
                              ✦
                            </span>
                            <span className="satisfaction-btn__num">
                              {level.value}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 任意3：詳細メモ */}
                  <div className="record-field">
                    <div className="record-field__label-row">
                      <label
                        className="record-field__label"
                        htmlFor="choice-memo-input"
                      >
                        ひとことメモ{' '}
                        <span className="record-field__opt">任意</span>
                      </label>
                      {memo.length >= 180 && (
                        <span
                          className="record-field__counter"
                          aria-live="polite"
                        >
                          {memo.length} / {MEMO_MAX}
                        </span>
                      )}
                    </div>
                    <textarea
                      id="choice-memo-input"
                      className="record-textarea"
                      rows={2}
                      value={memo}
                      onChange={(event) => setMemo(event.target.value)}
                      placeholder="感じたことや残しておきたいメモがあれば自由に"
                      maxLength={MEMO_MAX}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="record-sheet__footer">
            <button
              type="submit"
              id="submit-choice-btn"
              className="record-submit-btn"
              disabled={!canSubmit}
            >
              {isEditMode
                ? '✦ 変更を保存する'
                : dayOffset === 'yesterday'
                  ? '✦ 昨日の星を残す'
                  : '✦ 夜空に星を残す'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function RecordSheet({
  isOpen,
  todayDate,
  editingEntry,
  onClose,
  onSave,
}) {
  if (!isOpen) return null;

  return (
    <RecordSheetDialog
      key={editingEntry ? editingEntry.id : `new-${todayDate}`}
      todayDate={todayDate}
      editingEntry={editingEntry}
      onClose={onClose}
      onSave={onSave}
    />
  );
}
