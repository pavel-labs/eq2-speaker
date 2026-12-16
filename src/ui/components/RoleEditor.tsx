import { CHARACTERS, getRole, type Character, type CustomRole } from '../../roles';
import type { Language, Settings } from '../../shared';
import { getPiperVoices } from '../../voices';
import { useT } from '../i18nContext';
import { Select } from './fields';

interface Props {
  name: string;
  lang: Language;
  roles: Settings['roles'];
  onChange: (role: CustomRole | null) => void;
  onListen: () => void;
}

export function RoleEditor({ name, lang, roles, onChange, onListen }: Props) {
  const t = useT();
  const { voice, character } = getRole(name, lang, roles);
  const custom = roles[name];

  return (
    <div className="role">
      <Select
        label={t('role.voice')}
        value={voice.id}
        options={getPiperVoices(lang).map(({ id, name }) => ({ value: id, label: name }))}
        onChange={(voiceId) => onChange({ ...custom, voiceId })}
      />
      <Select
        label={t('role.character')}
        value={character}
        options={(Object.keys(CHARACTERS) as Character[]).map((value) => ({
          value,
          label: t(`character.${value}`),
        }))}
        onChange={(value) => onChange({ ...custom, character: value })}
      />
      <div className="buttons">
        <button onClick={onListen}>{t('role.listen')}</button>
        {custom && <button onClick={() => onChange(null)}>{t('role.reset')}</button>}
      </div>
    </div>
  );
}
