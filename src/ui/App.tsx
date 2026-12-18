import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { getT } from '../i18n';
import type { CustomRole } from '../roles';
import type { AppInfo, Message, Settings } from '../shared';
import { api } from './api';
import { MessageList } from './components/MessageList';
import { SettingsPanel } from './components/SettingsPanel';
import { I18nProvider } from './i18nContext';
import { speak, stopSpeech } from './speech';

const MAX_MESSAGES = 50;

function isConfigured({ game, folder, regions }: Settings) {
  return !!(game === 'eq2' ? folder : regions[`${game}.dialog`]);
}

export function App({ info }: { info: AppInfo }) {
  const [settings, setSettings] = useState(info.settings);
  const [status, setStatus] = useState(info.status);
  const [newVersion, setNewVersion] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [showSettings, setShowSettings] = useState(!isConfigured(info.settings));
  const [locked, setLocked] = useState(false);

  const t = useMemo(() => getT(settings.uiLang), [settings.uiLang]);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useEffect(() => {
    api.onSettings(setSettings);
    api.onStatus(setStatus);
    api.onSkip(stopSpeech);
    api.onUpdateReady(setNewVersion);
    api.onLocked((isLocked) => {
      setLocked(isLocked);
      if (isLocked) setShowSettings(false);
    });
    api.onMessage((message) => {
      setMessages((current) => [...current, message].slice(-MAX_MESSAGES));
      if (message.priority === 'requested') setShowSettings(false);
      if (message.priority !== 'normal') stopSpeech();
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

  function changeRole(name: string, role: CustomRole | null) {
    const roles = { ...settings.roles };
    if (role) {
      roles[name] = role;
    } else {
      delete roles[name];
    }
    updateSettings({ roles });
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
            <h1>Questlingo</h1>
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
            <SettingsPanel
              settings={settings}
              version={info.version}
              onChange={updateSettings}
              onTest={testTranslation}
            />
          ) : (
            <MessageList
              messages={messages}
              settings={settings}
              locked={locked}
              onReplay={replay}
              onChangeRole={changeRole}
            />
          )}
        </main>
        {!locked && (
          <footer>
            <span role="status">{status}</span>
            {newVersion && (
              <button onClick={() => api.installUpdate()}>
                {t('update', { version: newVersion })}
              </button>
            )}
          </footer>
        )}
      </div>
    </I18nProvider>
  );
}
