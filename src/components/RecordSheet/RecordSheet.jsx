import { useEffect, useState } from 'react';
import {
  CATEGORIES,
  CATEGORY_MAP,
  REASON_PRESETS,
  SATISFACTION_LEVELS,
} from '../../constants/choices';
import './RecordSheet.css';

export default function RecordSheet({ isOpen, onClose, onSave }) {
  const [category, setCategory] = useState('learn');
  const [content, setContent] = useState('');
  const [showOptional, setShowOptional] = useState(false);
  const [reasonPreset, setReasonPreset] = useState(null);
  const [reasonText, setReasonText] = useState('');
  const [satisfaction, setSatisfaction] = useState(null);
  const [memo, setMemo] = useState('');

  // シートが開いている間は背面スクロールを止め、Escapeキーでも閉じられるようにする
  useEffect(() => {
    if (!isOpen) return undefined;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeCategory = CATEGORY_MAP[category] || CATEGORIES[0];
  const canSubmit = Boolean(category && content.trim().length > 0);
  const optionalCount = [
    reasonPreset || reasonText.trim(),
    satisfaction,
    memo.trim(),
  ].filter(Boolean).length;

  const resetForm = () => {
    setCategory('learn');
    setContent('');
    setShowOptional(false);
    setReasonPreset(null);
    setReasonText('');
    setSatisfaction(null);
    setMemo('');
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!canSubmit) return;

    onSave({
      category,
      content: content.trim(),
      reasonPreset,
      reasonText: reasonText.trim(),
      satisfaction,
      memo: memo.trim(),
    });
    resetForm();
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
        className="record-sheet"
        id="record-sheet-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="record-sheet-title"
      >
        <div className="record-sheet__handle" aria-hidden="true" />

        <div className="record-sheet__top-bar">
          <div>
            <h2 className="record-sheet__title" id="record-sheet-title">
              選択を星に残す
            </h2>
            <p className="record-sheet__subtitle">
              カテゴリーとひとことだけで記録できます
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
              <label
                className="record-field__label"
                htmlFor="choice-content-input"
              >
                どんな選択をしましたか？{' '}
                <span className="record-field__req">必須</span>
              </label>
              <input
                id="choice-content-input"
                type="text"
                className="record-input"
                value={content}
                onChange={(event) => setContent(event.target.value)}
                placeholder={activeCategory.placeholder}
                maxLength={80}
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
                      maxLength={60}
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
                    <label
                      className="record-field__label"
                      htmlFor="choice-memo-input"
                    >
                      ひとことメモ{' '}
                      <span className="record-field__opt">任意</span>
                    </label>
                    <textarea
                      id="choice-memo-input"
                      className="record-textarea"
                      rows={2}
                      value={memo}
                      onChange={(event) => setMemo(event.target.value)}
                      placeholder="感じたことや残しておきたいメモがあれば自由に"
                      maxLength={240}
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
              ✦ 夜空に星を残す
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
