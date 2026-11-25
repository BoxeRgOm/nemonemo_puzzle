import { Storage, User } from '@apps-in-toss/web-framework';

/**
 * 사용자 식별키(익명 hash)를 받아 그 사용자의 최고 점수를 기기 저장소에 보관한다.
 * 식별키를 받지 못하는 환경(구버전 토스 앱 등)에서는 'local' 키로 대신 저장한다.
 */
export type Profile = { userKey: string; best: bigint };

const bestKey = (userKey: string) => `nemo-nemo:best:${userKey}`;

export async function loadProfile(): Promise<Profile> {
  let userKey = 'local';
  try {
    const res = await User.getAnonymousKey();
    if (res?.hash) userKey = res.hash;
  } catch {
    // 식별키를 못 받아도 게임은 그대로 시작한다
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
