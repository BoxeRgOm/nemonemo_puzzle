import { useState } from 'react';
import { ChevronLeft, ChevronRight } from '../components/icons';
import { VERSION_LABEL } from '../game/version';
import { HowToModal } from './HowTo';
import { NoticeModal } from './Notice';
import './More.css';

const DEVELOPER_NAME = 'BoxerGom';
const CONTACT_EMAIL = 'artipact@gmail.com';

type Modal = 'none' | 'notice' | 'howto';

/** 인트로의 더보기 버튼으로 들어오는 화면: 게임 이름·버전, 공지사항, 게임 방법, 튜토리얼, 만든이·문의처 */
export function More({ onBack, onTutorial }: { onBack: () => void; onTutorial: () => void }) {
  const [modal, setModal] = useState<Modal>('none');
  const close = () => setModal('none');

  return (
    <main className="more canvas">
      <div className="more-top">
        <button type="button" className="more-back" aria-label="뒤로 가기" onClick={onBack}>
          <ChevronLeft size={24} />
        </button>
      </div>

      <header className="more-head">
        <h1 className="more-title">
          <span className="more-title-sub">돌려돌려!</span>
          <span className="more-title-main">네모네모</span>
        </h1>
        <p className="more-version">게임 버전 {VERSION_LABEL}</p>
      </header>

      <nav className="more-menu" aria-label="더보기 메뉴">
        <button type="button" className="more-item" onClick={() => setModal('notice')}>
          <span>공지사항</span>
          <ChevronRight size={20} />
        </button>
        <button type="button" className="more-item" onClick={() => setModal('howto')}>
          <span>게임 방법</span>
          <ChevronRight size={20} />
        </button>
        <button type="button" className="more-item" onClick={onTutorial}>
          <span>튜토리얼</span>
          <ChevronRight size={20} />
        </button>
      </nav>

      <dl className="more-info">
        <div className="more-info-row">
          <dt>만든이</dt>
          <dd>{DEVELOPER_NAME}</dd>
        </div>
        <div className="more-info-row">
          <dt>문의사항</dt>
          <dd>{CONTACT_EMAIL}</dd>
        </div>
      </dl>

      {modal === 'notice' && <NoticeModal onClose={close} />}
      {modal === 'howto' && <HowToModal onClose={close} />}
    </main>
  );
}
