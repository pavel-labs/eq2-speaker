import { useEffect, useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { Api, HotkeyName, RegionName, Settings } from '../shared';
import { onVoices, russianVoices } from './speech';

interface Props { s: Settings; set(patch: Partial<Settings>): void; api: Api; onTest(): void }
type KeysOf<T> = { [K in keyof Settings]: Settings[K] extends T ? K : never }[keyof Settings];

const HOTKEYS: [HotkeyName, string][] = [
  ['quest', 'Прочитать квест'], ['skip', 'Прервать речь'],
  ['lock', 'Закрепить окно'], ['hide', 'Скрыть окно'],
];

function Group({ title, children }: { title: string; children: ReactNode }) {
  return <fieldset><legend>{title}</legend>{children}</fieldset>;
}

function accelerator(e: KeyboardEvent): string | null {
  const key = e.code.replace(/^Key|^Digit/, '');
  if (!/^([A-Z0-9]|F\d{1,2})$/.test(key)) return null;
  const mods = [e.ctrlKey && 'Control', e.altKey && 'Alt', e.shiftKey && 'Shift'].filter(Boolean);
  if (!mods.some((m) => m !== 'Shift') && !/^F\d/.test(key)) return null; // иначе клавиша пропадёт в игре
  return [...mods, key].join('+');
}

export function SettingsPanel({ s, set, api, onTest }: Props) {
  const uid = useId();
  const [voices, setVoices] = useState(russianVoices);
  const [recording, setRecording] = useState<HotkeyName | null>(null);
  useEffect(() => onVoices(() => setVoices(russianVoices())), []);

  const check = (key: KeysOf<boolean>, label: string) => (
    <label className="check">
      <input type="checkbox" checked={s[key]} onChange={(e) => set({ [key]: e.target.checked })} />{label}
    </label>
  );
  const range = (key: KeysOf<number>, label: string, min: number, max: number, step: number, show: (n: number) => string) => (
    <div className="row">
      <label htmlFor={uid + key}>{label}</label>
      <input id={uid + key} type="range" min={min} max={max} step={step} value={s[key]}
        onChange={(e) => set({ [key]: Number(e.target.value) })} />
      <output>{show(s[key])}</output>
    </div>
  );
  const voice = (key: 'voice' | 'questVoice', label: string, first: string) => (
    <div className="row">
      <label htmlFor={uid + key}>{label}</label>
      <select id={uid + key} value={s[key]} disabled={!voices.length} onChange={(e) => set({ [key]: e.target.value })}>
        <option value="">{voices.length ? first : 'Русский голос не установлен'}</option>
        {voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name}</option>)}
      </select>
    </div>
  );
  const region = (name: RegionName, label: string) => (
    <div className="row">
      <span>{label}</span>
      <span className="buttons">
        <button onClick={() => api.selectRegion(name)}>{s[name] ? 'Выбрать заново' : 'Выделить на экране'}</button>
        {s[name] && <button onClick={() => api.clearRegion(name)}>Убрать</button>}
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
      <Group title="Игра">
        <div className="row">
          <span>Папка EverQuest II</span>
          <button className="path" title={s.folder} onClick={() => api.chooseFolder()}>{s.folder || 'Выбрать...'}</button>
        </div>
        {check('speakNpc', 'Озвучивать реплики NPC')}
        {check('nearby', 'Показывать реплики всех NPC рядом, а не только обращённые ко мне')}
      </Group>
      <Group title="Квесты">
        {region('journal', 'Журнал квестов')}
        {region('offer', 'Окно нового квеста')}
        <p className="hint">Откройте нужное окно в игре и обведите его текст. Не двигайте это окно после выбора.</p>
        {check('autoQuest', 'Новый квест переводить и озвучивать сразу, один раз')}
        {range('autoInterval', 'Проверять экран каждые', 1, 10, 1, (n) => `${n} с`)}
        <button onClick={() => api.forgetQuests()}>Забыть прочитанные квесты</button>
      </Group>
      <Group title="Голос">
        {voice('voice', 'Голос NPC', 'Первый доступный')}
        {voice('questVoice', 'Голос квестов', 'Как у NPC')}
        {range('rate', 'Скорость', 0.5, 2.5, 0.1, (n) => `${n.toFixed(1)}×`)}
        {range('pitch', 'Высота', 0.5, 1.5, 0.05, percent)}
        {range('volume', 'Громкость', 0, 1, 0.05, percent)}
        {check('varyNpc', 'Разная высота голоса у разных NPC')}
        <button onClick={onTest}>Перевести тестовую фразу</button>
      </Group>
      <Group title="Вид">
        {range('fontSize', 'Размер текста', 12, 30, 1, (n) => `${n}`)}
        {range('opacity', 'Непрозрачность', 0.3, 1, 0.05, percent)}
        {check('showOriginal', 'Показывать английский текст')}
      </Group>
      <Group title="Горячие клавиши">
        {HOTKEYS.map(([name, label]) => (
          <div className="row" key={name}>
            <span>{label}</span>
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
            >{recording === name ? 'Нажмите сочетание...' : s.hotkeys[name].replace('Control', 'Ctrl')}</button>
          </div>
        ))}
      </Group>
      <Group title="Исправления перевода">
        <label className="hint" htmlFor={uid + 'fix'}>По одному на строку: неверное слово = правильное слово</label>
        <textarea id={uid + 'fix'} rows={4} placeholder="Кинос = Кейнос" defaultValue={s.corrections}
          onBlur={(e) => set({ corrections: e.target.value })} />
      </Group>
      <button onClick={() => api.resetSettings()}>Сбросить настройки</button>
    </div>
  );
}
