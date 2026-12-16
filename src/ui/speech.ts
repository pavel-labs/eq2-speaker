import { useEffect, useState } from 'react';
import type { Language, Message, Settings, Speech } from '../shared';
import { splitSentences } from '../text';
import { findPiperVoice, getVoiceId } from '../voices';
import { api } from './api';

interface SpeechOptions {
  piperVoiceId: string | null;
  windowsVoice: SpeechSynthesisVoice | null;
  rate: number;
  pitch: number;
  volume: number;
}

const audioContext = new AudioContext();

let session = 0;
let queue: Promise<void> = Promise.resolve();
let stopCurrent = () => {};

function getWindowsVoices(lang: Language) {
  return speechSynthesis.getVoices().filter((voice) => voice.lang.toLowerCase().startsWith(lang));
}

export function useWindowsVoices(lang: Language) {
  const [voices, setVoices] = useState(() => getWindowsVoices(lang));

  useEffect(() => {
    const updateVoices = () => setVoices(getWindowsVoices(lang));
    updateVoices();
    speechSynthesis.addEventListener('voiceschanged', updateVoices);
    return () => speechSynthesis.removeEventListener('voiceschanged', updateVoices);
  }, [lang]);

  return voices;
}

function getPitchOffset(name: string) {
  let hash = 0;
  for (const char of name) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  return ((hash % 9) - 4) / 20;
}

function playAudio({ samples, sampleRate }: Speech, { pitch, volume }: SpeechOptions) {
  const buffer = audioContext.createBuffer(1, samples.length, sampleRate);
  buffer.copyToChannel(samples, 0);

  const gain = audioContext.createGain();
  gain.gain.value = volume;
  gain.connect(audioContext.destination);

  const source = audioContext.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = pitch;
  source.connect(gain);

  return new Promise<void>((resolve) => {
    source.onended = () => resolve();
    stopCurrent = () => source.stop();
    source.start();
  });
}

function playWithWindows(text: string, { windowsVoice, rate, pitch, volume }: SpeechOptions) {
  if (!windowsVoice) return Promise.resolve();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = windowsVoice;
  utterance.lang = windowsVoice.lang;
  utterance.rate = rate;
  utterance.pitch = pitch;
  utterance.volume = volume;

  return new Promise<void>((resolve) => {
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
    stopCurrent = () => {
      speechSynthesis.cancel();
      resolve();
    };
    speechSynthesis.speak(utterance);
  });
}

async function play(sentences: string[], options: SpeechOptions, currentSession: number) {
  const { piperVoiceId, rate, pitch } = options;

  // Raising the pitch also speeds up the playback, so the speech itself has to be slower
  const synthesize = (text: string | undefined) =>
    text && piperVoiceId ? api.synthesize(piperVoiceId, text, rate / pitch) : null;

  let nextSpeech = currentSession === session ? synthesize(sentences[0]) : null;
  for (const [index, sentence] of sentences.entries()) {
    const speech = await nextSpeech;
    if (currentSession !== session) return;

    nextSpeech = synthesize(sentences[index + 1]);
    if (speech) {
      await playAudio(speech, options);
    } else {
      await playWithWindows(sentence, options);
    }
  }
}

export function stopSpeech() {
  session += 1;
  queue = Promise.resolve();
  stopCurrent();
  stopCurrent = () => {};
}

export function speak(message: Message, settings: Settings) {
  if (!message.translation) return;

  const voiceId = getVoiceId(settings, message.kind);
  const windowsVoices = getWindowsVoices(message.lang);
  const isVaried = message.kind === 'npc' && settings.varyNpc;

  const options: SpeechOptions = {
    piperVoiceId: findPiperVoice(voiceId, message.lang)?.id ?? null,
    windowsVoice:
      windowsVoices.find((voice) => voice.voiceURI === voiceId) ?? windowsVoices[0] ?? null,
    rate: settings.rate,
    pitch: settings.pitch + (isVaried ? getPitchOffset(message.speaker) : 0),
    volume: settings.volume,
  };
  const sentences = message.translation.split('\n').flatMap(splitSentences);
  const currentSession = session;

  queue = queue.then(() => play(sentences, options, currentSession)).catch(console.error);
}
