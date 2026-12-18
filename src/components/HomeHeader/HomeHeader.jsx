import './HomeHeader.css';

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

function formatJapaneseDate(date = new Date()) {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const weekday = WEEKDAYS[date.getDay()];
  return `${month}月${day}日（${weekday}）`;
}

export default function HomeHeader({ totalStars, todayCount }) {
  const formattedDate = formatJapaneseDate();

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
