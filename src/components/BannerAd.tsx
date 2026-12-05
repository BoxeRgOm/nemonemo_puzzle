import { TossAds, isMinVersionSupported } from '@apps-in-toss/web-framework';
import { useEffect, useRef, useState } from 'react';

const isTestBuild = import.meta.env.DEV || import.meta.env.VITE_LEADERBOARD_SUBMIT === 'off';

type AdsConfig = { bannerAdGroupId?: string };

/**
 * 배너 광고 그룹 ID.
 * - 개발 서버·테스트 빌드: 토스 테스트 ID(테스트 중 실제 ID를 쓰면 광고 정책 위반)
 * - 출시 빌드: 프로젝트 루트 ads.config.json(.gitignore 대상)의 실제 ID. 비어 있으면 배너를 감춘다
 * 검수는 출시 번들에 테스트 ID 문자열이 남아 있으면 반려하므로, 두 값은 빌드 종류에 따라
 * 한쪽만 번들에 들어가도록 빌드 시점 상수(isTestBuild)로 나눈다.
 */
const BANNER_AD_GROUP_ID: string = isTestBuild
  ? 'ait-ad-test-banner-id'
  : (
      Object.values(
        import.meta.glob<AdsConfig>('/ads.config.json', { eager: true, import: 'default' }),
      )[0]?.bannerAdGroupId ?? ''
    ).trim();

/** 배너 API는 토스 앱 5.241.0 이상에서만 쓸 수 있다. 미만이면 빈 화면이 나올 수 있어 감춘다 */
function isBannerAvailable(): boolean {
  try {
    return (
      BANNER_AD_GROUP_ID !== '' &&
      TossAds.initialize.isSupported() &&
      TossAds.attachBanner.isSupported() &&
      isMinVersionSupported({ android: '5.241.0', ios: '5.241.0' })
    );
  } catch {
    return false;
  }
}

// SDK 초기화는 앱 전체에서 한 번만 한다. 다시 부르면 'Already initialized' 오류가 난다
let initPromise: Promise<boolean> | null = null;
function ensureInitialized(): Promise<boolean> {
  if (!initPromise) {
    initPromise = new Promise<boolean>((resolve) => {
      try {
        TossAds.initialize({
          callbacks: {
            onInitialized: () => resolve(true),
            onInitializationFailed: (error) => {
              console.warn('[ads] 배너 광고 초기화에 실패했어요:', error);
              resolve(false);
            },
          },
        });
      } catch (error) {
        console.warn('[ads] 배너 광고 초기화에 실패했어요:', error);
        resolve(false);
      }
    });
  }
  return initPromise;
}

/** 화면 맨 아래에 고정하는 토스 인앱 배너 광고. 지원하지 않는 환경에서는 아무것도 그리지 않는다 */
export function BannerAd({ className }: { className?: string }) {
  const [available] = useState(isBannerAvailable);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!available) return undefined;
    let alive = true;
    let attached: { destroy: () => void } | undefined;

    void ensureInitialized().then((ok) => {
      if (!ok || !alive || !containerRef.current) return;
      try {
        attached = TossAds.attachBanner(BANNER_AD_GROUP_ID, containerRef.current, {
          theme: 'light',
          tone: 'blackAndWhite',
          variant: 'expanded',
          callbacks: {
            onNoFill: () => console.info('[ads] 표시할 배너 광고가 없어요'),
            onAdFailedToRender: (payload) =>
              console.warn('[ads] 배너 광고를 그리지 못했어요:', payload.error.message),
          },
        });
      } catch (error) {
        console.warn('[ads] 배너 광고를 붙이지 못했어요:', error);
      }
    });

    return () => {
      alive = false;
      attached?.destroy();
    };
  }, [available]);

  if (!available) return null;

  // 광고를 붙이는 엘리먼트 안은 비워 둔다. 너비 100%, 고정 높이 102px(공식 권장)
  return (
    <div className={className}>
      <div ref={containerRef} style={{ width: '100%', height: '102px' }} />
    </div>
  );
}
