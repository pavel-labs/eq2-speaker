import type { Message, Settings } from '../shared';

const synth = window.speechSynthesis;
const active = new Set<SpeechSynthesisUtterance>(); // держим ссылки, иначе Chromium теряет речь

export const russianVoices = () => synth.getVoices().filter((v) => v.lang.toLowerCase().startsWith('ru'));
export const onVoices = (fn: () => void) => synth.addEventListener('voiceschanged', fn);

export function stopSpeech() {
  synth.cancel();
  active.clear();
}

/** Постоянная для имени поправка высоты: от -0.2 до +0.2 */
function npcPitch(name: string) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return ((h % 9) - 4) / 20;
}

export function speak(m: Pick<Message, 'kind' | 'speaker' | 'ru'>, s: Settings) {
  const voices = russianVoices();
  if (!m.ru || !voices.length) return;
  const wanted = (m.kind === 'quest' && s.questVoice) || s.voice;
  const voice = voices.find((v) => v.voiceURI === wanted) ?? voices[0];
  for (const part of m.ru.split('\n')) {
    const u = new SpeechSynthesisUtterance(part);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = s.rate;
    u.volume = s.volume;
    u.pitch = Math.max(0.1, s.pitch + (m.kind === 'npc' && s.varyNpc ? npcPitch(m.speaker) : 0));
    u.onend = u.onerror = () => active.delete(u);
    active.add(u);
    synth.speak(u);
  }
}
