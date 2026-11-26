import { Username } from '@xq/protocol';
import { type FormEvent, useState } from 'react';
import { useT } from '../../i18n/index.ts';
import { ApiFailure, api } from '../../lib/api.ts';
import { navigate } from '../../lib/router.ts';
import { authStore } from '../../stores/auth.ts';

export function LoginPage() {
  const t = useT();
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const parsedName = Username.safeParse(name);
    if (!parsedName.success) return setError(t('login.badName'));
    setBusy(true);
    setError('');
    try {
      const me = await api.login({ name: parsedName.data, password });
      authStore.set({ status: 'signedIn', name: me.name });
      navigate('/', true);
    } catch (err) {
      setError(t(`error.${err instanceof ApiFailure ? err.code : 'SERVER_ERROR'}`));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="login" onSubmit={submit}>
      <div className="seal">棋</div>
      <h2>{t('login.title')}</h2>
      <div className="field">
        <label htmlFor="login-name">{t('login.name')}</label>
        <input id="login-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="username" maxLength={16} />
      </div>
      <div className="field">
        <label htmlFor="login-password">{t('login.password')}</label>
        <input
          id="login-password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={t('login.passwordPlaceholder')}
          autoComplete="current-password"
        />
      </div>
      <p className="err" role="alert">
        {error}
      </p>
      <button className="btn primary wide" type="submit" disabled={busy || !name || !password}>
        {t('login.submit')}
      </button>
      <p className="note">{t('login.note')}</p>
    </form>
  );
}
