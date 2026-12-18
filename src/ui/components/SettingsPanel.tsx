import { UI_LANGUAGES, type TranslationKey, type UiLanguage } from '../../i18n';
import {
  GAMES,
  LANGUAGES,
  type Game,
  type HotkeyName,
  type Language,
  type RegionName,
  type Settings,
} from '../../shared';
import { getDefaultNarrator, getPiperVoices } from '../../voices';
import { api } from '../api';
import { useT } from '../i18nContext';
import { useWindowsVoices } from '../speech';
import { Checkbox, Section, Select, Slider, TextField } from './fields';
import { HotkeyField } from './HotkeyField';
import { RegionField } from './RegionField';

const REGIONS: Record<Game, [RegionName, TranslationKey][]> = {
  eq2: [
    ['eq2.journal', 'settings.journal'],
    ['eq2.offer', 'settings.offer'],
  ],
  ddo: [
    ['ddo.dialog', 'settings.dialog'],
    ['ddo.chat', 'settings.chat'],
    ['ddo.journal', 'settings.journal'],
  ],
  other: [
    ['other.dialog', 'settings.otherDialog'],
    ['other.name', 'settings.otherName'],
    ['other.journal', 'settings.journal'],
  ],
};

const HINTS: Record<Game, TranslationKey> = {
  eq2: 'settings.regionHint',
  ddo: 'settings.ddoHint',
  other: 'settings.otherHint',
};

const AUTO_LABELS: Record<Game, TranslationKey> = {
  eq2: 'settings.autoQuest',
  ddo: 'settings.autoDialog',
  other: 'settings.autoText',
};

const HOTKEYS: HotkeyName[] = ['quest', 'skip', 'lock', 'hide'];

const languageOptions = Object.entries(LANGUAGES).map(([code, { name }]) => ({
  value: code as Language,
  label: name,
}));

const uiLanguageOptions = Object.entries(UI_LANGUAGES).map(([code, name]) => ({
  value: code as UiLanguage,
  label: name,
}));

const formatPercent = (value: number) => `${Math.round(value * 100)}%`;
const formatRate = (value: number) => `${value.toFixed(1)}×`;

interface Props {
  settings: Settings;
  version: string;
  onChange: (patch: Partial<Settings>) => void;
  onTest: () => void;
}

export function SettingsPanel({ settings, version, onChange, onTest }: Props) {
  const t = useT();
  const windowsVoices = useWindowsVoices(settings.lang);
  const narrator = getDefaultNarrator(settings.lang);
  const { game } = settings;
  const isEq2 = game === 'eq2';
  const gameOptions = Object.entries(GAMES).map(([id, name]) => ({
    value: id as Game,
    label: name ?? t('settings.otherGame'),
  }));

  function bind<K extends keyof Settings>(key: K) {
    return {
      value: settings[key],
      onChange: (value: Settings[K]) => onChange({ [key]: value }),
    };
  }

  const voiceOptions = [
    ...getPiperVoices(settings.lang).map((voice) => ({
      value: voice.id,
      label: `Piper: ${voice.name}`,
    })),
    ...windowsVoices.map((voice) => ({ value: voice.voiceURI, label: voice.name })),
  ];
  const hasVoice = (id: string) => voiceOptions.some((option) => option.value === id);

  return (
    <div className="settings">
      <Section title={t('settings.languages')}>
        <Select label={t('settings.targetLang')} options={languageOptions} {...bind('lang')} />
        <Select label={t('settings.uiLang')} options={uiLanguageOptions} {...bind('uiLang')} />
      </Section>

      <Section title={t('settings.game')}>
        <Select label={t('settings.gameName')} options={gameOptions} {...bind('game')} />
        {isEq2 && (
          <div className="row">
            <span>{t('settings.folder')}</span>
            <button className="path" title={settings.folder} onClick={() => api.chooseFolder()}>
              {settings.folder || t('settings.choose')}
            </button>
          </div>
        )}
        <Checkbox label={t('settings.speakNpc')} {...bind('speakNpc')} />
        {isEq2 && <Checkbox label={t('settings.nearby')} {...bind('nearby')} />}
      </Section>

      <Section title={t(isEq2 ? 'settings.quests' : 'settings.screen')}>
        {REGIONS[game].map(([name, label]) => (
          <RegionField
            key={name}
            name={name}
            label={t(label)}
            selected={!!settings.regions[name]}
          />
        ))}
        <p className="hint">{t(HINTS[game])}</p>
        <Checkbox label={t(AUTO_LABELS[game])} {...bind('autoQuest')} />
        <Slider
          label={t('settings.autoInterval')}
          min={1}
          max={10}
          step={1}
          format={(n) => t('settings.seconds', { n })}
          {...bind('autoInterval')}
        />
        {isEq2 && <button onClick={() => api.forgetQuests()}>{t('settings.forget')}</button>}
      </Section>

      <Section title={t('settings.translation')}>
        <Select
          label={t('settings.engine')}
          options={[
            { value: 'local', label: t('settings.engineLocal') },
            { value: 'ollama', label: t('settings.engineOllama') },
          ]}
          {...bind('engine')}
        />
        {settings.engine === 'ollama' && (
          <>
            <TextField label={t('settings.model')} {...bind('ollamaModel')} />
            <Checkbox label={t('settings.gpu')} {...bind('ollamaGpu')} />
            <button onClick={() => api.pullModel()}>{t('settings.download')}</button>
            <p className="hint">{t('settings.ollamaHint')}</p>
          </>
        )}
      </Section>

      <Section title={t('settings.voice')}>
        <Select
          label={t('settings.narratorVoice')}
          options={[
            { value: '', label: t('settings.autoVoice', { name: narrator.name }) },
            ...voiceOptions,
          ]}
          value={hasVoice(settings.questVoice) ? settings.questVoice : ''}
          onChange={(questVoice) => onChange({ questVoice })}
        />
        <Checkbox label={t('settings.castNpc')} {...bind('castNpc')} />
        {settings.castNpc ? (
          <p className="hint">{t('settings.castHint')}</p>
        ) : (
          <>
            <Select
              label={t('settings.npcVoice')}
              options={voiceOptions}
              value={hasVoice(settings.voice) ? settings.voice : voiceOptions[0].value}
              onChange={(voice) => onChange({ voice })}
            />
            <p className="hint">{t('settings.voiceHint')}</p>
          </>
        )}
        <Slider
          label={t('settings.rate')}
          min={0.5}
          max={2.5}
          step={0.1}
          format={formatRate}
          {...bind('rate')}
        />
        <Slider
          label={t('settings.pitch')}
          min={0.5}
          max={1.5}
          step={0.05}
          format={formatPercent}
          {...bind('pitch')}
        />
        <Slider
          label={t('settings.volume')}
          min={0}
          max={1}
          step={0.05}
          format={formatPercent}
          {...bind('volume')}
        />
        <button onClick={onTest}>{t('settings.test')}</button>
      </Section>

      <Section title={t('settings.view')}>
        <Slider label={t('settings.fontSize')} min={12} max={30} step={1} {...bind('fontSize')} />
        <Slider
          label={t('settings.opacity')}
          min={0.3}
          max={1}
          step={0.05}
          format={formatPercent}
          {...bind('opacity')}
        />
        <Checkbox label={t('settings.showOriginal')} {...bind('showOriginal')} />
      </Section>

      <Section title={t('settings.hotkeys')}>
        {HOTKEYS.map((name) => (
          <HotkeyField
            key={name}
            label={t(`hotkey.${name}`)}
            value={settings.hotkeys[name]}
            onChange={(accelerator) =>
              onChange({ hotkeys: { ...settings.hotkeys, [name]: accelerator } })
            }
          />
        ))}
      </Section>

      {(['glossary', 'corrections'] as const).map((name) => (
        <Section key={name} title={t(`settings.${name}`)}>
          <label className="hint" htmlFor={name}>
            {t(`settings.${name}Hint`)}
          </label>
          <textarea
            key={settings.lang}
            id={name}
            rows={4}
            defaultValue={settings[name][settings.lang]}
            onBlur={(e) =>
              onChange({ [name]: { ...settings[name], [settings.lang]: e.target.value } })
            }
          />
        </Section>
      ))}

      <Section title={t('settings.updates')}>
        <Checkbox label={t('settings.autoUpdate')} {...bind('autoUpdate')} />
        <p className="hint">{t('settings.version', { version })}</p>
      </Section>

      <button onClick={() => api.resetSettings()}>{t('settings.reset')}</button>
    </div>
  );
}
