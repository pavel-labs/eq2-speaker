import { useEffect, useRef } from 'react';
import type { Message } from '../../shared';
import { useT } from '../i18nContext';

interface Props {
  messages: Message[];
  showOriginal: boolean;
  canReplay: boolean;
  onReplay: (message: Message) => void;
}

export function MessageList({ messages, showOriginal, canReplay, onReplay }: Props) {
  const t = useT();
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages]);

  if (messages.length === 0) return <p className="hint">{t('empty')}</p>;

  return (
    <>
      {messages.map((message) => (
        <article key={message.id}>
          <div className="speaker">
            {message.speaker}
            {canReplay && message.translation && (
              <button
                title={t('repeat')}
                aria-label={`${t('repeat')}: ${message.speaker}`}
                onClick={() => onReplay(message)}
              >
                ▶
              </button>
            )}
          </div>
          <div className="translation">{message.translation ?? message.text}</div>
          {!message.translation && <div className="original">{t('noTranslation')}</div>}
          {message.translation && showOriginal && <div className="original">{message.text}</div>}
        </article>
      ))}
      <div ref={endRef} />
    </>
  );
}
