import { IntroDemo } from './IntroDemo';
import './Intro.css';

type Props = {
  best: bigint;
  onStart: () => void;
  onMore: () => void;
};

export function Intro({ best, onStart, onMore }: Props) {
  return (
    <main className="intro canvas">
      <header className="intro-head">
        <div className="intro-title-row">
          <div className="intro-more">
            <MoreButton onClick={onMore} />
          </div>
          <h1 className="intro-title">
            <span className="intro-title-sub">돌려돌려!</span>
            <span className="intro-title-main">네모네모</span>
          </h1>
        </div>
      </header>

      <div className="intro-cta">
        {best > 0n && <p className="intro-best">내 최고 점수 {best.toLocaleString('ko-KR')}점</p>}
        <button type="button" className="nemo-btn nemo-btn-primary intro-start" onClick={onStart}>
          게임 시작
        </button>
      </div>

      <section className="intro-rules" aria-label="게임 방법">
        <IntroDemo />
      </section>
    </main>
  );
}

/** 인트로 왼쪽 위에 두는 작은 둥근 더보기 버튼(가로 점 세 개). 누르면 더보기 화면으로 간다 */
function MoreButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="intro-more-btn" aria-label="더보기" onClick={onClick}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <circle cx="5" cy="12" r="2" />
        <circle cx="12" cy="12" r="2" />
        <circle cx="19" cy="12" r="2" />
      </svg>
    </button>
  );
}
