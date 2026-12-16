import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { getT } from '../i18n';
import type { Message, Settings } from '../shared';
import { api } from './api';
import { MessageList } from './components/MessageList';
import { SettingsPanel } from './components/SettingsPanel';
import { I18nProvider } from './i18nContext';
import { speak, stopSpeech } from './speech';

const MAX_MESSAGES = 50;

interface Props {
  initialSettings: Settings;
  initialStatus: string;
}

export function App({ initialSettings, initialStatus }: Props) {
  const [settings, setSettings] = useState(initialSettings);
  const [status, setStatus] = useState(initialStatus);
  const [messages, setMessages] = useState<Message[]>([]);
  const [showSettings, setShowSettings] = useState(!initialSettings.folder);
  const [locked, setLocked] = useState(false);

  const t = useMemo(() => getT(settings.uiLang), [settings.uiLang]);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useEffect(() => {
    api.onSettings(setSettings);
    api.onStatus(setStatus);
    api.onSkip(stopSpeech);
    api.onLocked((isLocked) => {
      setLocked(isLocked);
      if (isLocked) setShowSettings(false);
    });
    api.onMessage((message) => {
      setMessages((current) => [...current, message].slice(-MAX_MESSAGES));
      if (message.urgent) {
        setShowSettings(false);
        stopSpeech();
      }
      const { muted, speakNpc } = settingsRef.current;
      if (!muted && (message.kind === 'quest' || speakNpc)) {
        speak(message, settingsRef.current);
      }
    });
  }, []);

  useEffect(() => {
    document.documentElement.lang = settings.uiLang;
  }, [settings.uiLang]);

  function updateSettings(patch: Partial<Settings>) {
    setSettings((current) => ({ ...current, ...patch }));
    api.updateSettings(patch);
  }

  function toggleMuted() {
    if (!settings.muted) stopSpeech();
    updateSettings({ muted: !settings.muted });
  }

  function replay(message: Message) {
    stopSpeech();
    speak(message, settings);
  }

  function testTranslation() {
    setShowSettings(false);
    api.testTranslation();
  }

  return (
    <I18nProvider value={t}>
      <div className="app" style={{ '--font-size': `${settings.fontSize}px` } as CSSProperties}>
        {!locked && (
          <header>
            <h1>EQ2 Speaker</h1>
            <button className="primary" onClick={() => api.readQuest()}>
              {t('quest')}
            </button>
            <button onClick={toggleMuted}>{settings.muted ? t('soundOff') : t('soundOn')}</button>
            <button aria-expanded={showSettings} onClick={() => setShowSettings(!showSettings)}>
              {showSettings ? t('ready') : t('settings')}
            </button>
            <button aria-label={t('close')} onClick={() => api.quit()}>
              ✕
            </button>
          </header>
        )}
        <main>
          {showSettings ? (
            <SettingsPanel settings={settings} onChange={updateSettings} onTest={testTranslation} />
          ) : (
            <MessageList
              messages={messages}
              showOriginal={settings.showOriginal}
              canReplay={!locked}
              onReplay={replay}
            />
          )}
        </main>
        {!locked && <footer role="status">{status}</footer>}
      </div>
    </I18nProvider>
  );
}
