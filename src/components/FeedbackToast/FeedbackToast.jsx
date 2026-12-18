import './FeedbackToast.css';

export default function FeedbackToast({ feedback }) {
  if (!feedback) return null;

  return (
    <div
      className="feedback-toast"
      id="feedback-toast"
      role="status"
      aria-live="polite"
    >
      <span
        className="feedback-toast__star"
        style={{ color: feedback.color || '#E8C382' }}
        aria-hidden="true"
      >
        ✦
      </span>
      <p className="feedback-toast__text">{feedback.message}</p>
    </div>
  );
}
