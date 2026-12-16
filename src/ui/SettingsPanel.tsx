import { useEffect, useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import { UI_LANGS, type Key, type T, type UiLang } from '../i18n';
import { LANGS, type Api, type Engine, type HotkeyName, type Lang, type RegionName, type Settings } from '../shared';
import { onVoices, voicesFor } from './speech';

interface Props { s: Settings; t: T; set(patch: Partial<Settings>): void; api: Api; onTest(): void }
type KeysOf<T> = { [K in keyof Settings]: Settings[K] extends T ? K : never }[keyof Settings];

const HOTKEYS: [HotkeyName, Key][] = [
  ['quest', 'keyQuest'], ['skip', 'keySkip'],
  ['lock', 'keyLock'], ['hide', 'keyHide'],
];

function Group({ title, children }: { title: string; children: ReactNode }) {
  return <fieldset><legend>{title}</legend>{children}</fieldset>;
}

function accelerator(e: KeyboardEvent): string | null {
  const key = e.code.replace(/^Key|^Digit/, '');
  if (!/^([A-Z0-9]|F\d{1,2})$/.test(key)) return null;
  const mods = [e.ctrlKey && 'Control', e.altKey && 'Alt', e.shiftKey && 'Shift'].filter(Boolean);
  if (!mods.some((m) => m !== 'Shift') && !/^F\d/.test(key)) return null; // otherwise the game would lose this key
  return [...mods, key].join('+');
}

export function SettingsPanel({ s, t, set, api, onTest }: Props) {
  const uid = useId();
  const [voices, setVoices] = useState(() => voicesFor(s.lang));
  const [recording, setRecording] = useState<HotkeyName | null>(null);
  useEffect(() => {
    const refresh = () => setVoices(voicesFor(s.lang));
    refresh();
    return onVoices(refresh);
  }, [s.lang]);

  const check = (key: KeysOf<boolean>, label: Key) => (
    <label className="check">
      <input type="checkbox" checked={s[key]} onChange={(e) => set({ [key]: e.target.checked })} />{t(label)}
    </label>
  );
  const range = (key: KeysOf<number>, label: Key, min: number, max: number, step: number, show: (n: number) => string) => (
    <div className="row">
      <label htmlFor={uid + key}>{t(label)}</label>
      <input id={uid + key} type="range" min={min} max={max} step={step} value={s[key]}
        onChange={(e) => set({ [key]: Number(e.target.value) })} />
      <output>{show(s[key])}</output>
    </div>
  );
  const voice = (key: 'voice' | 'questVoice', label: Key, first: Key) => (
    <div className="row">
      <label htmlFor={uid + key}>{t(label)}</label>
      <select id={uid + key} value={voices.some((v) => v.voiceURI === s[key]) ? s[key] : ''} disabled={!voices.length} onChange={(e) => set({ [key]: e.target.value })}>
        <option value="">{t(voices.length ? first : 'noVoice')}</option>
        {voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name}</option>)}
      </select>
    </div>
  );
  const region = (name: RegionName) => (
    <div className="row">
      <span>{t(name)}</span>
      <span className="buttons">
        <button onClick={() => api.selectRegion(name)}>{t(s[name] ? 'reselect' : 'select')}</button>
        {s[name] && <button onClick={() => api.clearRegion(name)}>{t('remove')}</button>}
      </span>
    </div>
  );
  const stopRecording = () => {
    setRecording(null);
    void api.suspendHotkeys(false);
  };
  const percent = (n: number) => `${Math.round(n * 100)}%`;

  return (
    <div className="settings">
      <Group title={t('languages')}>
        <div className="row">
          <label htmlFor={uid + 'lang'}>{t('targetLang')}</label>
          <select id={uid + 'lang'} value={s.lang} onChange={(e) => set({ lang: e.target.value as Lang })}>
            {Object.entries(LANGS).map(([code, { name }]) => <option key={code} value={code} lang={code}>{name}</option>)}
          </select>
        </div>
        {s.lang !== 'ru' && s.engine === 'local' && <p className="hint">{t('bigModel')}</p>}
        <div className="row">
          <label htmlFor={uid + 'ui'}>{t('uiLang')}</label>
          <select id={uid + 'ui'} value={s.uiLang} onChange={(e) => set({ uiLang: e.target.value as UiLang })}>
            {Object.entries(UI_LANGS).map(([code, name]) => <option key={code} value={code} lang={code}>{name}</option>)}
          </select>
        </div>
      </Group>
      <Group title={t('game')}>
        <div className="row">
          <span>{t('folder')}</span>
          <button className="path" title={s.folder} onClick={() => api.chooseFolder()}>{s.folder || t('choose')}</button>
        </div>
        {check('speakNpc', 'speakNpc')}
        {check('nearby', 'nearby')}
      </Group>
      <Group title={t('quests')}>
        {region('journal')}
        {region('offer')}
        <p className="hint">{t('regionHint')}</p>
        {check('autoQuest', 'autoQuest')}
        {range('autoInterval', 'autoInterval', 1, 10, 1, (n) => t('seconds', { n }))}
        <button onClick={() => api.forgetQuests()}>{t('forget')}</button>
      </Group>
      <Group title={t('translation')}>
        <div className="row">
          <label htmlFor={uid + 'engine'}>{t('engine')}</label>
          <select id={uid + 'engine'} value={s.engine} onChange={(e) => set({ engine: e.target.value as Engine })}>
            <option value="local">{t('engineLocal')}</option>
            <option value="ollama">{t('engineOllama')}</option>
          </select>
        </div>
        {s.engine === 'ollama' && (
          <>
            <div className="row">
              <label htmlFor={uid + 'model'}>{t('model')}</label>
              <input id={uid + 'model'} type="text" defaultValue={s.ollamaModel} key={s.ollamaModel}
                onBlur={(e) => {
                  const model = e.target.value.trim();
                  if (model && model !== s.ollamaModel) set({ ollamaModel: model });
                }} />
            </div>
            {check('ollamaGpu', 'gpu')}
            <button onClick={() => api.pullModel()}>{t('download')}</button>
            <p className="hint">{t('ollamaHint')}</p>
          </>
        )}
      </Group>
      <Group title={t('voice')}>
        {voice('voice', 'npcVoice', 'firstVoice')}
        {voice('questVoice', 'questVoice', 'sameVoice')}
        {range('rate', 'rate', 0.5, 2.5, 0.1, (n) => `${n.toFixed(1)}×`)}
        {range('pitch', 'pitch', 0.5, 1.5, 0.05, percent)}
        {range('volume', 'volume', 0, 1, 0.05, percent)}
        {check('varyNpc', 'varyNpc')}
        <button onClick={onTest}>{t('test')}</button>
      </Group>
      <Group title={t('view')}>
        {range('fontSize', 'fontSize', 12, 30, 1, (n) => `${n}`)}
        {range('opacity', 'opacity', 0.3, 1, 0.05, percent)}
        {check('showOriginal', 'showOriginal')}
      </Group>
      <Group title={t('hotkeys')}>
        {HOTKEYS.map(([name, label]) => (
          <div className="row" key={name}>
            <span>{t(label)}</span>
            <button
              onClick={() => { setRecording(name); void api.suspendHotkeys(true); }}
              onBlur={() => recording === name && stopRecording()}
              onKeyDown={(e) => {
                if (recording !== name) return;
                e.preventDefault();
                if (e.key === 'Escape') return stopRecording();
                const key = accelerator(e);
                if (!key) return;
                setRecording(null);
                set({ hotkeys: { ...s.hotkeys, [name]: key } });
              }}
            >{recording === name ? t('pressKeys') : s.hotkeys[name].replace('Control', 'Ctrl')}</button>
          </div>
        ))}
      </Group>
      <Group title={t('corrections')}>
        <label className="hint" htmlFor={uid + 'fix'}>{t('correctionsHint')}</label>
        <textarea id={uid + 'fix'} rows={4} key={s.lang} defaultValue={s.corrections[s.lang] ?? ''}
          onBlur={(e) => set({ corrections: { ...s.corrections, [s.lang]: e.target.value } })} />
      </Group>
      <button onClick={() => api.resetSettings()}>{t('reset')}</button>
    </div>
  );
}
