import './BottomNav.css';

const NAV_ITEMS = [
  { id: 'home', label: 'ホーム', icon: '✦' },
  { id: 'review', label: '振り返り', icon: '☽' },
  { id: 'history', label: '履歴', icon: '≡' },
];

export default function BottomNav({ activeTab, onChangeTab }) {
  return (
    <nav className="bottom-nav" id="bottom-nav" aria-label="メインナビゲーション">
      {NAV_ITEMS.map((item) => {
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            id={`nav-tab-${item.id}`}
            type="button"
            className={
              isActive
                ? 'bottom-nav__item bottom-nav__item--active'
                : 'bottom-nav__item'
            }
            onClick={() => onChangeTab(item.id)}
            aria-current={isActive ? 'page' : undefined}
          >
            <span className="bottom-nav__icon" aria-hidden="true">
              {item.icon}
            </span>
            <span className="bottom-nav__label">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
