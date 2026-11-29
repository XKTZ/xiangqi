import { type ReactNode, useEffect } from 'react';
import { AiPage } from './features/ai/AiPage.tsx';
import { LoginPage } from './features/auth/LoginPage.tsx';
import { LobbyPage } from './features/lobby/LobbyPage.tsx';
import { LocalPage } from './features/local/LocalPage.tsx';
import { ReviewPage } from './features/review/ReviewPage.tsx';
import { RoomPage } from './features/room/RoomPage.tsx';
import { useT } from './i18n/index.ts';
import { matchRoute, navigate, usePathname } from './lib/router.ts';
import { refreshAuth, signOut, useAuth } from './stores/auth.ts';
import { setPref, usePrefs } from './stores/prefs.ts';
import { useToast } from './stores/toast.ts';

function TopBar({ name }: { name: string | null }) {
  const t = useT();
  const { lang } = usePrefs();
  return (
    <header className="top">
      <a
        className="brand"
        href="/"
        onClick={(e) => {
          e.preventDefault();
          navigate('/');
        }}
      >
        <b>{t('app.name')}</b>
        <span>{t('app.tagline')}</span>
      </a>
      <nav className="nav">
        <button type="button" onClick={() => navigate('/')}>
          {t('nav.lobby')}
        </button>
        <button type="button" onClick={() => navigate('/local')}>
          {t('nav.local')}
        </button>
        <button type="button" onClick={() => navigate('/ai')}>
          {t('nav.ai')}
        </button>
        <button type="button" onClick={() => setPref('lang', lang === 'zh' ? 'en' : 'zh')}>
          {t('lang.switch')}
        </button>
      </nav>
      {name && (
        <div className="user">
          <div className="avatar">{name.slice(0, 1).toUpperCase()}</div>
          <span>{name}</span>
          <button type="button" className="btn sm" onClick={() => void signOut().then(() => navigate('/login'))}>
            {t('nav.logout')}
          </button>
        </div>
      )}
    </header>
  );
}

function Toast() {
  const toast = useToast();
  return toast ? (
    <div className="toast" role="status" key={toast.id}>
      {toast.text}
    </div>
  ) : null;
}

export function App() {
  const t = useT();
  const auth = useAuth();
  const route = matchRoute(usePathname());
  const { lang } = usePrefs();

  useEffect(() => {
    void refreshAuth();
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.title = t('app.name');
  }, [lang, t]);

  // 同屏对弈、人机对弈与复盘不需要登录；其余页面需要
  const needsAuth = route.name === 'lobby' || route.name === 'room';
  useEffect(() => {
    if (auth.status === 'anonymous' && needsAuth) navigate('/login', true);
    if (auth.status === 'signedIn' && route.name === 'login') navigate('/', true);
  }, [auth.status, needsAuth, route.name]);

  const name = auth.status === 'signedIn' ? auth.name : null;
  let page: ReactNode = <p className="hint pad">{t('common.loading')}</p>;
  if (route.name === 'local') page = <LocalPage />;
  else if (route.name === 'ai') page = <AiPage />;
  else if (route.name === 'review') page = <ReviewPage />;
  else if (route.name === 'login') page = auth.status === 'anonymous' ? <LoginPage /> : page;
  else if (route.name === 'notFound') page = <p className="hint pad">{t('notFound.title')}</p>;
  else if (name && route.name === 'lobby') page = <LobbyPage me={name} />;
  else if (name && route.name === 'room') page = <RoomPage key={route.code} code={route.code} me={name} />;

  return (
    <>
      <TopBar name={name} />
      <main>{page}</main>
      <Toast />
    </>
  );
}
