import { formatJapaneseDate } from '../../utils/dateFormat';
import './HomeHeader.css';

export default function HomeHeader({ todayDate, totalStars, todayCount }) {
  const formattedDate = formatJapaneseDate(todayDate);

  return (
    <header className="home-header" id="home-header">
      <div className="home-header__titles">
        <p className="home-header__date">{formattedDate}の空</p>
        <h1 className="home-header__brand">Choice Log</h1>
      </div>

      <div
        className="home-header__stats"
        aria-label={`これまでに灯した星の数 ${totalStars}個`}
      >
        <span className="home-header__star-icon" aria-hidden="true">
          ✦
        </span>
        <div className="home-header__stat-text">
          <span className="home-header__stat-count">{totalStars}</span>
          <span className="home-header__stat-unit">個の星</span>
        </div>
        {todayCount > 0 && (
          <span className="home-header__today-tag">今日 +{todayCount}</span>
        )}
      </div>
    </header>
  );
}
