import { useState } from 'react';
import { BannerAd } from '../components/BannerAd';
import { NoticeButton, NoticeModal } from './Notice';
import './Intro.css';

export const DEVELOPER_NAME = 'BoxerGom';
export const APP_VERSION = 'v0.0.6';

type Props = {
  best: bigint;
  onStart: () => void;
};

const RULES = [
  '타일을 드래그해 2×2부터 6×6까지 정사각형으로 선택해요.',
  '선택한 영역을 드래그하면 가운데를 중심으로 돌아가요.',
  '손을 떼었을 때 같은 색 타일이 정사각형을 이루면 사라져요.',
  '한 번 선택해서 돌리는 것이 한 턴이에요. 터진 자리로 타일이 떨어지며 또 터지면 콤보예요.',
  '한 턴에 콤보까지 합쳐 n개를 터트리고 m번 터졌다면 n²×m점을 얻어요.',
  '턴이 끝나면 터트린 타일 1개당 0.25초씩 시간이 늘어나요(최대 60초).',
  '60초가 다 지나면 게임이 끝나요.',
];

export function Intro({ best, onStart }: Props) {
  const [noticeOpen, setNoticeOpen] = useState(false);

  return (
    <main className="intro canvas">
      <header className="intro-head">
        <div className="intro-title-row">
          <div className="intro-notice">
            <NoticeButton onClick={() => setNoticeOpen(true)} />
          </div>
          <h1 className="intro-title">
            <span className="intro-title-sub">돌려돌려!</span>
            <span className="intro-title-main">
              네모네모
              <span className="intro-version">{APP_VERSION}</span>
            </span>
          </h1>
        </div>
        <div className="intro-dev">
          <p className="intro-dev-name">만든이 : {DEVELOPER_NAME}</p>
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

      <BannerAd className="intro-ad" />

      {noticeOpen && <NoticeModal onClose={() => setNoticeOpen(false)} />}
    </main>
  );
}
