import { useState, type KeyboardEvent } from 'react';
import { api } from '../api';
import { useT } from '../i18nContext';

function getAccelerator(event: KeyboardEvent): string | null {
  const key = event.code.replace(/^Key|^Digit/, '');
  const isFunctionKey = /^F\d{1,2}$/.test(key);
  if (!isFunctionKey && !/^[A-Z0-9]$/.test(key)) return null;

  // A global shortcut without a modifier would block that key in the game
  if (!isFunctionKey && !event.ctrlKey && !event.altKey) return null;

  const parts = [];
  if (event.ctrlKey) parts.push('Control');
  if (event.altKey) parts.push('Alt');
  if (event.shiftKey) parts.push('Shift');
  return [...parts, key].join('+');
}

interface Props {
  label: string;
  value: string;
  onChange: (accelerator: string) => void;
}

export function HotkeyField({ label, value, onChange }: Props) {
  const t = useT();
  const [recording, setRecording] = useState(false);

  function startRecording() {
    setRecording(true);
    api.suspendHotkeys(true);
  }

  function cancelRecording() {
    if (!recording) return;
    setRecording(false);
    api.suspendHotkeys(false);
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (!recording) return;
    event.preventDefault();
    if (event.key === 'Escape') {
      cancelRecording();
      return;
    }
    const accelerator = getAccelerator(event);
    if (accelerator) {
      setRecording(false);
      onChange(accelerator);
    }
  }

  return (
    <div className="row">
      <span>{label}</span>
      <button onClick={startRecording} onBlur={cancelRecording} onKeyDown={handleKeyDown}>
        {recording ? t('settings.pressKeys') : value.replace('Control', 'Ctrl')}
      </button>
    </div>
  );
}
