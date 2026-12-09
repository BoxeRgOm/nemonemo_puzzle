import { Storage } from '@apps-in-toss/web-framework';

/** 튜토리얼을 한 번 본 기기인지 기록하는 키. 처음 접속한 사람에게만 튜토리얼을 자동으로 보여 준다 */
const SEEN_KEY = 'nemo-nemo:tutorial-seen';

export async function hasSeenTutorial(): Promise<boolean> {
  try {
    return (await Storage.getItem(SEEN_KEY)) === '1';
  } catch {
    // 저장소를 못 읽으면 튜토리얼을 다시 띄우지 않는다(매번 뜨는 것보다 낫다)
    return true;
  }
}

export async function markTutorialSeen(): Promise<void> {
  try {
    await Storage.setItem(SEEN_KEY, '1');
  } catch {
    // 저장 실패는 게임 진행을 막지 않는다
  }
}
