import { useEffect, useState } from 'react';
import { ChevronDown, Close } from '../components/icons';
import './Notice.css';

/** GitHub 저장소의 statics/notice.json. 파일만 고치면 앱을 다시 배포하지 않아도 공지가 바뀐다 */
const NOTICE_URL =
  'https://raw.githubusercontent.com/BoxeRgOm/nemonemo_puzzle/main/statics/notice.json';

type NoticeItem = {
  id: number;
  date: string;
  title: string;
  body: string;
  active: boolean;
};

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'done'; items: NoticeItem[] };

function parseNotices(data: unknown): NoticeItem[] {
  const list = Array.isArray(data) ? data : [data];
  return list
    .filter(
      (x): x is NoticeItem =>
        typeof x === 'object' &&
        x !== null &&
        typeof (x as NoticeItem).id === 'number' &&
        typeof (x as NoticeItem).title === 'string',
    )
    .map((x) => ({
      id: x.id,
      date: typeof x.date === 'string' ? x.date : '',
      title: x.title,
      body: typeof x.body === 'string' ? x.body : '',
      active: x.active === true,
    }))
    // active가 true인 공지만 보여준다
    .filter((x) => x.active)
    .sort((a, b) => b.id - a.id);
}

async function fetchNotices(): Promise<LoadState> {
  try {
    // 쿼리를 붙여 GitHub 쪽 캐시(약 5분)를 피하고 최신 파일을 받는다
    const res = await fetch(`${NOTICE_URL}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return { kind: 'done', items: parseNotices(await res.json()) };
  } catch (error) {
    console.warn('[notice] 공지를 불러오지 못했어요:', error);
    return { kind: 'error' };
  }
}

/** 버튼을 눌렀을 때 공지를 불러와 게시판 모달로 보여준다. active가 true인 공지만 보여준다 */
export function NoticeModal({ onClose }: { onClose: () => void }) {
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  // 펼친 공지 id. null이면 아직 사용자가 누르지 않은 상태로, 가장 위(최신) 공지만 펼친다
  const [openIds, setOpenIds] = useState<Set<number> | null>(null);

  useEffect(() => {
    let alive = true;
    void fetchNotices().then((next) => {
      if (alive) setState(next);
    });
    return () => {
      alive = false;
    };
  }, []);

  const items = state.kind === 'done' ? state.items : [];
  const expanded = openIds ?? new Set(items.length > 0 ? [items[0].id] : []);

  const toggle = (id: number) => {
    const next = new Set(expanded);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setOpenIds(next);
  };

  const retry = () => {
    setState({ kind: 'loading' });
    void fetchNotices().then(setState);
  };

  return (
    <div className="game-dim" onClick={onClose}>
      <section
        className="notice-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="notice-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="notice-head">
          <h2 id="notice-title" className="notice-title">
            공지사항
          </h2>
          <button type="button" className="notice-close" aria-label="공지사항 닫기" onClick={onClose}>
            <Close size={22} />
          </button>
        </header>

        <div className="notice-body">
          {state.kind === 'loading' && <p className="notice-status">공지를 불러오고 있어요</p>}
          {state.kind === 'error' && (
            <div className="notice-status">
              <p>공지를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.</p>
              <button type="button" className="nemo-btn nemo-btn-secondary" onClick={retry}>
                다시 불러오기
              </button>
            </div>
          )}
          {state.kind === 'done' && state.items.length === 0 && (
            <p className="notice-status">아직 등록된 공지가 없어요</p>
          )}
          {state.kind === 'done' && state.items.length > 0 && (
            <ul className="notice-list">
              {state.items.map((item) => {
                const open = expanded.has(item.id);
                const bodyId = `notice-body-${item.id}`;
                return (
                  <li key={item.id} className={`notice-item${open ? ' is-open' : ''}`}>
                    <button
                      type="button"
                      className="notice-item-head"
                      aria-expanded={open}
                      aria-controls={bodyId}
                      onClick={() => toggle(item.id)}
                    >
                      <span className="notice-item-title">{item.title}</span>
                      {item.date && <time className="notice-item-date">{item.date}</time>}
                      <span className="notice-item-chevron">
                        <ChevronDown size={18} />
                      </span>
                    </button>
                    {open && (
                      <p id={bodyId} className="notice-item-body">
                        {item.body}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

/** 인트로 왼쪽 위에 두는 작은 둥근 공지 버튼(확성기 아이콘) */
export function NoticeButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="notice-btn" aria-label="공지사항 보기" onClick={onClick}>
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M3 10v4a1 1 0 0 0 1 1h3l6 4V5L7 9H4a1 1 0 0 0-1 1Z" />
        <path d="M17 9a4 4 0 0 1 0 6" />
        <path d="M19.5 6.5a7.5 7.5 0 0 1 0 11" />
      </svg>
    </button>
  );
}
