/** 개발 서버와 테스트 빌드(build:test)면 true. 출시 빌드(build)면 false */
export const IS_TEST_BUILD =
  import.meta.env.DEV || import.meta.env.VITE_LEADERBOARD_SUBMIT === 'off';

/** 화면에 보여 주는 게임 버전. 테스트 빌드는 끝에 (dev)를 붙인다 */
export const VERSION_LABEL = `v${__APP_VERSION__}${IS_TEST_BUILD ? ' (dev)' : ''}`;
