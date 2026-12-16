import { useEffect, useRef, useState } from 'react';
import type { CustomRole } from '../../roles';
import type { Message, Settings } from '../../shared';
import { useT } from '../i18nContext';
import { RoleEditor } from './RoleEditor';

interface Props {
  messages: Message[];
  settings: Settings;
  locked: boolean;
  onReplay: (message: Message) => void;
  onChangeRole: (name: string, role: CustomRole | null) => void;
}

export function MessageList({ messages, settings, locked, onReplay, onChangeRole }: Props) {
  const t = useT();
  const endRef = useRef<HTMLDivElement>(null);
  const [editedId, setEditedId] = useState<number | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages]);

  if (messages.length === 0) return <p className="hint">{t('empty')}</p>;

  function renderSpeaker({ id, kind, speaker }: Message) {
    if (kind === 'quest' || locked) return speaker;
    return (
      <button
        className="name"
        title={t('role.edit')}
        aria-expanded={editedId === id}
        onClick={() => setEditedId(editedId === id ? null : id)}
      >
        {speaker}
      </button>
    );
  }

  return (
    <>
      {messages.map((message) => (
        <article key={message.id}>
          <div className="speaker">
            {renderSpeaker(message)}
            {!locked && message.translation && (
              <button
                className="replay"
                title={t('repeat')}
                aria-label={`${t('repeat')}: ${message.speaker}`}
                onClick={() => onReplay(message)}
              >
                ▶
              </button>
            )}
          </div>
          {editedId === message.id && !locked && (
            <RoleEditor
              name={message.speaker}
              lang={message.lang}
              roles={settings.roles}
              onChange={(role) => onChangeRole(message.speaker, role)}
              onListen={() => onReplay(message)}
            />
          )}
          <div className="translation">{message.translation ?? message.text}</div>
          {!message.translation && <div className="original">{t('noTranslation')}</div>}
          {message.translation && settings.showOriginal && (
            <div className="original">{message.text}</div>
          )}
          {message.replies.length > 0 && (
            <ol className="replies" aria-label={t('replies')}>
              {message.replies.map((reply, index) => (
                <li key={index}>{reply}</li>
              ))}
            </ol>
          )}
        </article>
      ))}
      <div ref={endRef} />
    </>
  );
}
