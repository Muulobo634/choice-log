import { Component } from 'react';
import './ErrorBoundary.css';

/**
 * 予期せぬ描画エラーが発生した際に真っ白な画面を防ぎ、穏やかな復旧導線を表示する
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="app-shell">
          <main className="error-fallback" role="alert">
            <div className="error-fallback__card">
              <span className="error-fallback__star" aria-hidden="true">
                ✦
              </span>
              <h1 className="error-fallback__title">
                画面の表示中に問題が起きました
              </h1>
              <p className="error-fallback__body">
                ご不便をおかけします。端末内に保存されている星や振り返りの記録自体はそのまま残っています。下のボタンから再読み込みをお試しください。
              </p>
              <button
                type="button"
                className="error-fallback__btn"
                onClick={this.handleReload}
              >
                ページを再読み込みする
              </button>
            </div>
          </main>
        </div>
      );
    }

    return this.props.children;
  }
}
