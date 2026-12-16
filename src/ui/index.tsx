import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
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

  const set = (patch: Partial<Settings>) => {
    setS((old) => ({ ...old, ...patch }));
    void api.set(patch);
  };

  return (
    <div className="app" style={{ '--size': `${s.fontSize}px` } as React.CSSProperties}>
      {!locked && (
        <header>
          <h1>EQ2 Speaker</h1>
          <button className="main" onClick={() => api.readQuest()}>▶ Квест</button>
          <button onClick={() => { if (!s.muted) stopSpeech(); set({ muted: !s.muted }); }}>
            {s.muted ? 'Звук выкл' : 'Звук вкл'}
          </button>
          <button aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Готово' : 'Настройки'}</button>
          <button aria-label="Закрыть" onClick={() => api.quit()}>✕</button>
        </header>
      )}
      <main>
        {open ? (
          <SettingsPanel s={s} set={set} api={api} onTest={() => { setOpen(false); void api.test(); }} />
        ) : (
          <>
            {!messages.length && <p className="hint">Реплики NPC появятся здесь сами. Чтобы прочитать квест, откройте его в игре и нажмите «▶ Квест».</p>}
            {messages.map((m) => (
              <article key={m.id}>
                <div className="who">
                  {m.speaker}
                  {m.ru && !locked && (
                    <button aria-label={`Повторить: ${m.speaker}`} title="Повторить" onClick={() => { stopSpeech(); speak(m, s); }}>▶</button>
                  )}
                </div>
                <div className="ru">{m.ru ?? m.text}</div>
                {!m.ru && <div className="en">Без перевода</div>}
                {m.ru && s.showOriginal && <div className="en">{m.text}</div>}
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
