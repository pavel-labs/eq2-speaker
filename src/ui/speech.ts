import { useEffect, useState } from 'react';
import type { Language, Message, Settings } from '../shared';

const synth = window.speechSynthesis;

// Chromium may garbage-collect an utterance while it is still playing
const activeUtterances = new Set<SpeechSynthesisUtterance>();

function getVoices(lang: Language) {
  return synth.getVoices().filter((voice) => voice.lang.toLowerCase().startsWith(lang));
}

export function useVoices(lang: Language) {
  const [voices, setVoices] = useState(() => getVoices(lang));

  useEffect(() => {
    const updateVoices = () => setVoices(getVoices(lang));
    updateVoices();
    synth.addEventListener('voiceschanged', updateVoices);
    return () => synth.removeEventListener('voiceschanged', updateVoices);
  }, [lang]);

  return voices;
}

export function stopSpeech() {
  synth.cancel();
  activeUtterances.clear();
}

function getPitchOffset(name: string) {
  let hash = 0;
  for (const char of name) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  return ((hash % 9) - 4) / 20;
}

export function speak(message: Message, settings: Settings) {
  const voices = getVoices(message.lang);
  if (!message.translation || voices.length === 0) return;

  const isQuest = message.kind === 'quest';
  const voiceUri = (isQuest && settings.questVoice) || settings.voice;
  const voice = voices.find((item) => item.voiceURI === voiceUri) ?? voices[0];
  const pitchOffset = !isQuest && settings.varyNpc ? getPitchOffset(message.speaker) : 0;

  for (const paragraph of message.translation.split('\n')) {
    const utterance = new SpeechSynthesisUtterance(paragraph);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = settings.rate;
    utterance.volume = settings.volume;
    utterance.pitch = settings.pitch + pitchOffset;
    utterance.onend = () => activeUtterances.delete(utterance);
    utterance.onerror = () => activeUtterances.delete(utterance);

    activeUtterances.add(utterance);
    synth.speak(utterance);
  }
}
