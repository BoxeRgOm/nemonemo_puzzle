type Props = {
  onCancel: () => void;
  onConfirm: () => void;
};

/** 메인화면에서 뒤로가기를 눌렀을 때 띄우는 종료 확인 모달 */
export function ExitConfirm({ onCancel, onConfirm }: Props) {
  return (
    <div className="game-dim">
      <div className="game-modal" role="dialog" aria-modal="true" aria-labelledby="exit-title">
        <p id="exit-title" className="game-modal-title">
          Nemo Nemo를 종료할까요?
        </p>
        <div className="game-modal-actions">
          <button type="button" className="nemo-btn nemo-btn-secondary" onClick={onCancel}>
            취소
          </button>
          <button type="button" className="nemo-btn nemo-btn-primary" onClick={onConfirm}>
            종료
          </button>
        </div>
      </div>
    </div>
  );
}
