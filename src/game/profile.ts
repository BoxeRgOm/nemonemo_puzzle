import { Storage, User } from '@apps-in-toss/web-framework';

/**
 * 사용자 식별키(익명 hash)를 받아 그 사용자의 최고 점수를 기기 저장소에 보관한다.
 * 식별키를 받지 못하는 환경(구버전 토스 앱 등)에서는 'local' 키로 대신 저장한다.
 */
export type Profile = { userKey: string; best: bigint };

// v0.0.6에서 점수 계산이 2ⁿ → n²로 바뀌어, 최고 점수를 새 키(best-v2)에 따로 저장한다
const bestKey = (userKey: string) => `nemo-nemo:best-v2:${userKey}`;
// 2ⁿ 방식 시절의 최고 점수 키. 불러올 때 지운다
const legacyBestKey = (userKey: string) => `nemo-nemo:best:${userKey}`;

export async function loadProfile(): Promise<Profile> {
  let userKey = 'local';
  try {
    const res = await User.getAnonymousKey();
    if (res?.hash) userKey = res.hash;
  } catch {
    // 식별키를 못 받아도 게임은 그대로 시작한다
  }

  try {
    await Storage.removeItem(legacyBestKey(userKey));
  } catch {
    // 예전 기록을 못 지워도 새 키만 읽으므로 게임에는 영향이 없다
  }

  let best = 0n;
  try {
    const saved = await Storage.getItem(bestKey(userKey));
    if (saved && /^\d+$/.test(saved)) best = BigInt(saved);
  } catch {
    // 저장소를 못 읽으면 0점부터 시작한다
  }
  return { userKey, best };
}

export async function saveBest(userKey: string, best: bigint): Promise<void> {
  try {
    await Storage.setItem(bestKey(userKey), best.toString());
  } catch {
    // 저장 실패는 게임 진행을 막지 않는다
  }
}
