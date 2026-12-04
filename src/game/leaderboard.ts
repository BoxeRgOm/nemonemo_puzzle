import { Environment, Game } from '@apps-in-toss/web-framework';

/**
 * 토스 게임센터 리더보드 연동.
 * - 토스 앱 5.221.0 이상, 게임 앱에서만 동작한다.
 * - 콘솔에서 앱 정보가 승인되기 전에는 LEADERBOARD_NOT_FOUND가 돌아온다.
 * 실패해도 게임 진행을 막지 않도록 모든 오류를 삼킨다.
 */

export function isLeaderboardSupported(): boolean {
  try {
    return Game.openLeaderboard.isSupported();
  } catch {
    return false;
  }
}

/**
 * 테스트용 빌드인지 판단한다.
 * - 빌드 플래그: `npm run build:test`로 만든 번들은 점수를 제출하지 않는다(확실한 방법).
 * - 런타임 보조 판단: 로컬 개발(deploymentId 'local'), 샌드박스, QR 테스트 링크(intoss-private://).
 *   QR 테스트 진입 여부는 토스 앱 버그로 아직 intoss://로 보일 수 있어 빌드 플래그를 기준으로 삼는다.
 */
function isTestBuild(): boolean {
  if (import.meta.env.VITE_LEADERBOARD_SUBMIT === 'off') return true;
  try {
    if (Environment.deploymentId === 'local') return true;
    if (Environment.environment === 'sandbox') return true;
    if (Environment.initialURL.startsWith('intoss-private:')) return true;
  } catch {
    // 토스 앱 밖(브라우저 등)에서는 판단할 수 없으니 제출 시도 자체가 아래에서 걸러진다
  }
  return false;
}

/** 게임이 끝났을 때 한 번만 부른다(진입 직후 호출은 피한다). 테스트 빌드에서는 제출하지 않는다 */
export async function submitLeaderboardScore(score: bigint): Promise<void> {
  if (score <= 0n) return;
  if (isTestBuild()) {
    console.info('[leaderboard] 테스트 빌드라 점수를 제출하지 않아요:', score.toString());
    return;
  }
  try {
    if (!Game.setLeaderboardScore.isSupported()) return;
    // 점수는 숫자 문자열로 보낸다. 2ⁿ 점수가 커도 정수 문자열 그대로 전달한다
    const result = await Game.setLeaderboardScore({ score: score.toString() });
    if (result && result.statusCode !== 'SUCCESS') {
      console.warn('[leaderboard] 점수 제출 실패:', result.statusCode);
    }
  } catch (error) {
    console.warn('[leaderboard] 점수 제출 오류:', error);
  }
}

export async function openLeaderboard(): Promise<void> {
  try {
    await Game.openLeaderboard();
  } catch (error) {
    console.warn('[leaderboard] 리더보드 열기 오류:', error);
  }
}
