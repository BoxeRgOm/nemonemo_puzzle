import { NavigationBar, SafeArea, closeView, graniteEvent } from '@apps-in-toss/web-framework';
import { useEffect, useRef, useState } from 'react';
import { isLeaderboardSupported, openLeaderboard } from './game/leaderboard';
import { type Profile, loadProfile, saveBest } from './game/profile';
import { ExitConfirm } from './screens/ExitConfirm';
import { Game } from './screens/Game';
import { Intro } from './screens/Intro';
import { More } from './screens/More';
import './screens/common.css';

type Screen = 'intro' | 'game' | 'more';

function applySafeArea(insets: { top: number; bottom: number }) {
  const root = document.documentElement;
  root.style.setProperty('--safe-top', `${insets.top}px`);
  root.style.setProperty('--safe-bottom', `${insets.bottom}px`);
}

function App() {
  const [screen, setScreen] = useState<Screen>('intro');
  const [profile, setProfile] = useState<Profile>({ userKey: 'local', best: 0n });
  const [confirmExit, setConfirmExit] = useState(false);
  const screenRef = useRef<Screen>('intro');

  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  useEffect(() => {
    try {
      applySafeArea(SafeArea.get());
      return SafeArea.subscribe({ onEvent: applySafeArea });
    } catch {
      return undefined;
    }
  }, []);

  // 사용자 식별키와 저장된 최고 점수를 불러온다
  useEffect(() => {
    let alive = true;
    loadProfile().then((p) => {
      if (alive) setProfile(p);
    });
    return () => {
      alive = false;
    };
  }, []);

  // 상단 네비게이션 바(더보기 버튼 왼쪽)에 랭킹 버튼을 두고, 누르면 토스 게임센터 리더보드를 연다
  useEffect(() => {
    if (!isLeaderboardSupported()) return undefined;
    try {
      const unsubscribe = NavigationBar.subscribeAccessoryButton({
        onEvent: () => {
          void openLeaderboard();
        },
        onError: (error) => console.warn('[leaderboard] 랭킹 버튼 구독 오류:', error),
      });
      NavigationBar.addAccessoryButton({
        accessibilityLabel: '랭킹 보기',
        icon: { name: 'icon-trophy-mono' },
      }).catch((error) => console.warn('[leaderboard] 랭킹 버튼 추가 오류:', error));
      return () => {
        unsubscribe();
        NavigationBar.removeAccessoryButton().catch(() => {});
      };
    } catch {
      return undefined;
    }
  }, []);

  // 안드로이드 뒤로가기: 게임·더보기 화면이면 메인화면으로, 메인화면이면 종료 확인
  useEffect(() => {
    try {
      return graniteEvent.addEventListener('backEvent', {
        onEvent: () => {
          if (screenRef.current !== 'intro') {
            setScreen('intro');
          } else {
            setConfirmExit(true);
          }
        },
        onError: () => {},
      });
    } catch {
      return undefined;
    }
  }, []);

  const handleGameOver = (score: bigint) => {
    if (score <= profile.best) return;
    const next = { ...profile, best: score };
    setProfile(next);
    void saveBest(next.userKey, score);
  };

  const exitApp = () => {
    setConfirmExit(false);
    closeView().catch(() => {});
  };

  return (
    <>
      {screen === 'game' && (
        <Game best={profile.best} onGameOver={handleGameOver} onExit={() => setScreen('intro')} />
      )}
      {screen === 'more' && <More onBack={() => setScreen('intro')} />}
      {screen === 'intro' && (
        <Intro best={profile.best} onStart={() => setScreen('game')} onMore={() => setScreen('more')} />
      )}
      {confirmExit && <ExitConfirm onCancel={() => setConfirmExit(false)} onConfirm={exitApp} />}
    </>
  );
}

export default App;
