import { NavigationBar, SafeArea, closeView, graniteEvent } from '@apps-in-toss/web-framework';
import { useEffect, useRef, useState } from 'react';
import { isLeaderboardSupported, openLeaderboard } from './game/leaderboard';
import { type Profile, loadProfile, saveBest } from './game/profile';
import { hasSeenTutorial, markTutorialSeen } from './game/tutorial';
import { ExitConfirm } from './screens/ExitConfirm';
import { Game } from './screens/Game';
import { Intro } from './screens/Intro';
import { More } from './screens/More';
import { Tutorial } from './screens/Tutorial';
import './screens/common.css';

type Screen = 'intro' | 'game' | 'more' | 'tutorial';
/** 튜토리얼을 닫으면 돌아갈 화면 */
type TutorialFrom = 'intro' | 'more';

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
  const tutorialFromRef = useRef<TutorialFrom>('intro');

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

  // 처음 접속한 사람에게는 튜토리얼을 먼저 보여 준다(그사이 다른 화면으로 넘어갔으면 띄우지 않는다)
  useEffect(() => {
    let alive = true;
    hasSeenTutorial().then((seen) => {
      if (alive && !seen && screenRef.current === 'intro') openTutorial('intro');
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
          if (screenRef.current === 'tutorial') {
            closeTutorial();
          } else if (screenRef.current !== 'intro') {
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

  function openTutorial(from: TutorialFrom) {
    tutorialFromRef.current = from;
    screenRef.current = 'tutorial';
    setScreen('tutorial');
  }

  // X·닫기·뒤로가기 어느 쪽으로 닫아도 본 것으로 기록하고, 들어온 화면으로 돌아간다
  function closeTutorial() {
    void markTutorialSeen();
    screenRef.current = tutorialFromRef.current;
    setScreen(tutorialFromRef.current);
  }

  const exitApp = () => {
    setConfirmExit(false);
    closeView().catch(() => {});
  };

  return (
    <>
      {screen === 'game' && (
        <Game best={profile.best} onGameOver={handleGameOver} onExit={() => setScreen('intro')} />
      )}
      {screen === 'more' && (
        <More onBack={() => setScreen('intro')} onTutorial={() => openTutorial('more')} />
      )}
      {screen === 'tutorial' && <Tutorial onClose={closeTutorial} />}
      {screen === 'intro' && (
        <Intro best={profile.best} onStart={() => setScreen('game')} onMore={() => setScreen('more')} />
      )}
      {confirmExit && <ExitConfirm onCancel={() => setConfirmExit(false)} onConfirm={exitApp} />}
    </>
  );
}

export default App;
