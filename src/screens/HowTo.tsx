import { Close } from '../components/icons';
import { TIME_BONUS_PER_TILE_SEC, TIME_LIMIT_SEC } from '../game/logic';
import './Notice.css';
import './HowTo.css';

type Section = { title: string; items: string[] };

const SECTIONS: Section[] = [
  {
    title: '기본 조작',
    items: [
      '타일을 드래그해 2×2부터 6×6까지 정사각형으로 선택해요.',
      '선택한 영역을 드래그하면 가운데를 중심으로 돌아가요.',
      '선택한 영역을 탭해도 시계 방향으로 90°씩 돌아가요. 두 번 탭하면 180°, 세 번 탭하면 270°예요.',
      '돌린 뒤 같은 색 타일이 2×2 이상의 정사각형을 이루면 사라져요.',
      '사라지는 타일이 없으면 선택이 그대로 남아 있어 이어서 돌릴 수 있어요.',
      '사라진 자리로 위의 타일이 떨어지고, 빈 곳에는 새 타일이 채워져요.',
    ],
  },
  {
    title: '턴과 콤보',
    items: [
      '영역을 골라 한 번 돌리는 것이 한 턴이에요.',
      '타일이 떨어진 뒤 또 정사각형이 생겨 터지면 콤보예요. 콤보도 같은 턴이에요.',
    ],
  },
  {
    title: '점수',
    items: [
      '타일이 터질 때마다 (터진 타일 수)² × (몇 번째 터짐)² × 10점을 얻어요.',
      '처음 터지면 ×1, 콤보로 두 번째 터지면 ×4, 세 번째는 ×9, 네 번째는 ×16으로 커져요.',
      '같은 순간에 정사각형 여러 개가 터지면 모두 합쳐 한 번에 터진 타일로 세요.',
      '예) 2×2 하나(4개)가 터지면 4² × 1 × 10 = 160점',
      '예) 4개가 터지고 콤보로 4개가 더 터지면 160 + 4² × 4 × 10 = 800점',
    ],
  },
  {
    title: '시간',
    items: [
      `${TIME_LIMIT_SEC}초로 시작해요.`,
      `턴이 끝나면 그 턴에 터트린 타일 1개당 ${TIME_BONUS_PER_TILE_SEC}초씩 시간이 늘어나요. 콤보로 터진 타일도 포함해요.`,
      `남은 시간은 ${TIME_LIMIT_SEC}초를 넘지 않아요.`,
      '0초가 되면 게임이 끝나요. 타일이 터지는 중에 0초가 되면 그 턴의 점수와 시간을 먼저 더하고, 시간이 남으면 이어서 해요.',
    ],
  },
];

/** 더보기 화면의 '게임 방법' 모달. 공지사항 모달과 같은 틀을 쓴다 */
export function HowToModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="game-dim" onClick={onClose}>
      <section
        className="notice-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="howto-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="notice-head">
          <h2 id="howto-title" className="notice-title">
            게임 방법
          </h2>
          <button type="button" className="notice-close" aria-label="게임 방법 닫기" onClick={onClose}>
            <Close size={22} />
          </button>
        </header>

        <div className="notice-body howto-body">
          {SECTIONS.map((section) => (
            <section key={section.title} className="howto-section">
              <h3 className="howto-section-title">{section.title}</h3>
              <ul className="howto-list">
                {section.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </section>
    </div>
  );
}
