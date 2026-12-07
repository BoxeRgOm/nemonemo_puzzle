import './Intro.css';

type Props = {
  best: bigint;
  onStart: () => void;
  onMore: () => void;
};

const RULES = [
  '타일을 드래그해 2×2부터 6×6까지 정사각형으로 선택해요.',
  '선택한 영역을 드래그하면 가운데를 중심으로 돌아가요.',
  '손을 떼었을 때 같은 색 타일이 정사각형을 이루면 사라져요.',
  '타일을 많이 터트릴수록, 콤보가 많을수록 점수가 많이 올라가요.',
];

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

      <section className="intro-rules" aria-labelledby="intro-rules-title">
        <h2 id="intro-rules-title" className="intro-rules-title">
          게임 방법
        </h2>
        <ol className="intro-rules-list">
          {RULES.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ol>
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
