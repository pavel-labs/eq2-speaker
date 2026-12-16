import type { RegionName } from '../../shared';
import { api } from '../api';
import { useT } from '../i18nContext';

interface Props {
  name: RegionName;
  label: string;
  selected: boolean;
}

export function RegionField({ name, label, selected }: Props) {
  const t = useT();
  return (
    <div className="row">
      <span>{label}</span>
      <span className="buttons">
        <button onClick={() => api.selectRegion(name)}>
          {selected ? t('settings.reselect') : t('settings.select')}
        </button>
        {selected && <button onClick={() => api.clearRegion(name)}>{t('settings.remove')}</button>}
      </span>
    </div>
  );
}
