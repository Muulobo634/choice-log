import { useState } from 'react';
import { getCategoryInfo } from '../../constants/choices';
import { formatTime, getSatisfactionLabel } from '../../utils/dateFormat';
import './TodayChoices.css';

export default function TodayChoices({
  todayEntries,
  pastCount,
  periodPastCount,
  onEditEntry,
  onDeleteEntry,
  onOpenRecordSheet,
}) {
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  return (
    <section
      className="today-choices"
      id="today-choices-section"
      aria-labelledby="today-choices-heading"
    >
      <div className="today-choices__header">
        <h2 className="today-choices__title" id="today-choices-heading">
          今日の選択
        </h2>
        <span className="today-choices__count">
          {todayEntries.length > 0
            ? `${todayEntries.length}件の記録`
            : 'まだ記録はありません'}
        </span>
      </div>

      {todayEntries.length === 0 ? (
        <div className="today-choices__empty-card" id="today-empty-card">
          <p className="today-choices__empty-lead">
            すべての行動を記録しなくても大丈夫です。
          </p>
          <p className="today-choices__empty-body">
            本を数ページ読んだ、散歩をした、誰かに連絡した——そんな小さな選択を、気が向いたときにひとつだけ残してみてください。
          </p>
          <button
            type="button"
            id="empty-state-record-btn"
            className="today-choices__empty-action"
            onClick={onOpenRecordSheet}
          >
            ✦ 最初の星を残してみる
          </button>
        </div>
      ) : (
        <ul className="today-choices__list" id="today-choices-list">
          {todayEntries.map((entry) => {
            const category = getCategoryInfo(entry.category);
            const timeLabel = formatTime(entry.createdAt);
            const hasReason = Boolean(entry.reasonPreset || entry.reasonText);
            const isConfirming = confirmDeleteId === entry.id;

            return (
              <li
                key={entry.id}
                className="choice-card"
                id={`choice-card-${entry.id}`}
              >
                <div className="choice-card__top">
                  <span
                    className="choice-card__badge"
                    style={{
                      backgroundColor: category.softBg,
                      color: category.color,
                    }}
                  >
                    <span
                      className="choice-card__badge-dot"
                      style={{ backgroundColor: category.color }}
                      aria-hidden="true"
                    />
                    {category.label}
                  </span>

                  {timeLabel && (
                    <span className="choice-card__time">{timeLabel}</span>
                  )}

                  {!isConfirming ? (
                    <div className="choice-card__actions">
                      <button
                        type="button"
                        id={`edit-trigger-${entry.id}`}
                        className="choice-card__edit-btn"
                        onClick={() => onEditEntry(entry)}
                        aria-label={`「${entry.content}」の記録を編集する`}
                      >
                        編集
                      </button>
                      <button
                        type="button"
                        id={`delete-trigger-${entry.id}`}
                        className="choice-card__delete-btn"
                        onClick={() => setConfirmDeleteId(entry.id)}
                        aria-label={`「${entry.content}」の記録を取り消す`}
                      >
                        取り消す
                      </button>
                    </div>
                  ) : (
                    <div className="choice-card__confirm-group">
                      <button
                        type="button"
                        id={`confirm-delete-${entry.id}`}
                        className="choice-card__confirm-yes"
                        onClick={() => {
                          onDeleteEntry(entry.id);
                          setConfirmDeleteId(null);
                        }}
                      >
                        削除する
                      </button>
                      <button
                        type="button"
                        id={`cancel-delete-${entry.id}`}
                        className="choice-card__confirm-no"
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        戻る
                      </button>
                    </div>
                  )}
                </div>

                <p className="choice-card__content">{entry.content}</p>

                {(hasReason || entry.satisfaction || entry.memo) && (
                  <div className="choice-card__extras">
                    {hasReason && (
                      <div className="choice-card__reason">
                        <span className="choice-card__extra-label">理由：</span>
                        <span>
                          {[entry.reasonPreset, entry.reasonText]
                            .filter(Boolean)
                            .join(' / ')}
                        </span>
                      </div>
                    )}

                    {entry.satisfaction && (
                      <div
                        className="choice-card__satisfaction"
                        aria-label={`満足度 5段階中${entry.satisfaction}`}
                      >
                        <span className="choice-card__extra-label">
                          満足度：
                        </span>
                        <span
                          className="choice-card__stars"
                          aria-hidden="true"
                        >
                          {[1, 2, 3, 4, 5].map((num) => (
                            <span
                              key={num}
                              className={
                                num <= entry.satisfaction
                                  ? 'choice-card__star choice-card__star--filled'
                                  : 'choice-card__star'
                              }
                            >
                              ✦
                            </span>
                          ))}
                        </span>
                        <span className="choice-card__satisfaction-text">
                          {getSatisfactionLabel(entry.satisfaction)}
                        </span>
                      </div>
                    )}

                    {entry.memo && (
                      <p className="choice-card__memo">{entry.memo}</p>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {periodPastCount > 0 ? (
        <p className="today-choices__past-note" id="past-stars-note">
          ✦ この2週間の夜空には、今日以外の星も{periodPastCount}
          個輝いています（星をタップすると見返せます）
        </p>
      ) : (
        pastCount > 0 && (
          <p className="today-choices__past-note" id="past-stars-note">
            ✦ これまでの履歴に{pastCount}
            個の星が記録されています（「履歴」タブからいつでも見返せます）
          </p>
        )
      )}
    </section>
  );
}
