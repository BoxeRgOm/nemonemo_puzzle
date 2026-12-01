import { Game } from '@apps-in-toss/web-framework';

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

/** 게임이 끝났을 때 한 번만 부른다(진입 직후 호출은 피한다) */
export async function submitLeaderboardScore(score: bigint): Promise<void> {
  if (score <= 0n) return;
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
