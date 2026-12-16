import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { makeT } from '../i18n';
import type { Api, Message, Settings } from '../shared';
import { SettingsPanel } from './SettingsPanel';
import { speak, stopSpeech } from './speech';

declare global {
  interface Window { eq2: Api }
}
const api = window.eq2;
const MAX_MESSAGES = 50;

function App({ initial, initialStatus }: { initial: Settings; initialStatus: string }) {
  const [s, setS] = useState(initial);
  const [status, setStatus] = useState(initialStatus);
  const [messages, setMessages] = useState<Message[]>([]);
  const [open, setOpen] = useState(!initial.folder);
  const [locked, setLocked] = useState(false);
  const t = makeT(s.uiLang);
  const current = useRef(s);
  current.current = s;
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.onSettings(setS);
    api.onStatus(setStatus);
    api.onLocked((on) => {
      setLocked(on);
      if (on) setOpen(false);
    });
    api.onSkip(stopSpeech);
    api.onMessage((m) => {
      setMessages((list) => [...list, m].slice(-MAX_MESSAGES));
      const cfg = current.current;
      if (m.urgent) {
        setOpen(false);
        stopSpeech();
      }
      if (!cfg.muted && (m.kind === 'quest' || cfg.speakNpc)) speak(m, cfg);
    });
  }, []);
  useEffect(() => end.current?.scrollIntoView({ block: 'end' }), [messages, open, s.fontSize]);

  useEffect(() => void (document.documentElement.lang = s.uiLang), [s.uiLang]);

  const set = (patch: Partial<Settings>) => {
    setS((old) => ({ ...old, ...patch }));
    void api.set(patch);
  };

  return (
    <div className="app" style={{ '--size': `${s.fontSize}px` } as React.CSSProperties}>
      {!locked && (
        <header>
          <h1>EQ2 Speaker</h1>
          <button className="main" onClick={() => api.readQuest()}>{t('quest')}</button>
          <button onClick={() => { if (!s.muted) stopSpeech(); set({ muted: !s.muted }); }}>
            {t(s.muted ? 'soundOff' : 'soundOn')}
          </button>
          <button aria-expanded={open} onClick={() => setOpen(!open)}>{t(open ? 'ready' : 'settings')}</button>
          <button aria-label={t('close')} onClick={() => api.quit()}>✕</button>
        </header>
      )}
      <main>
        {open ? (
          <SettingsPanel s={s} t={t} set={set} api={api} onTest={() => { setOpen(false); void api.test(); }} />
        ) : (
          <>
            {!messages.length && <p className="hint">{t('empty')}</p>}
            {messages.map((m) => (
              <article key={m.id}>
                <div className="who">
                  {m.speaker}
                  {m.translation && !locked && (
                    <button aria-label={`${t('repeat')}: ${m.speaker}`} title={t('repeat')} onClick={() => { stopSpeech(); speak(m, s); }}>▶</button>
                  )}
                </div>
                <div className="translated">{m.translation ?? m.text}</div>
                {!m.translation && <div className="original">{t('noTranslation')}</div>}
                {m.translation && s.showOriginal && <div className="original">{m.text}</div>}
              </article>
            ))}
            <div ref={end} />
          </>
        )}
      </main>
      {!locked && <footer role="status">{status}</footer>}
    </div>
  );
}

void api.init().then(({ settings, status }) =>
  createRoot(document.getElementById('root')!).render(<App initial={settings} initialStatus={status} />));
