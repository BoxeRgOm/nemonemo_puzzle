import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  appName: 'nemonemo1',
  permissions: [],
  webBundleDir: 'dist',
  // 게임 미니앱: 네비게이션 바(더보기·닫기 버튼)를 투명 배경으로 화면 위에 띄운다
  navigationBar: {
    transparentBackground: true,
  },
});
