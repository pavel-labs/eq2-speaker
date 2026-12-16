import { useEffect, useState } from 'react';
import type { Language, Message, Settings, Speech } from '../shared';
import { getRole } from '../roles';
import { splitSentences } from '../text';
import { findPiperVoice, getDefaultNarrator } from '../voices';
import { api } from './api';

const NARRATOR_RATE = 0.95;

const TARGET_LOUDNESS = 0.09;
const MAX_GAIN = 4;
const ECHO_SECONDS = 1.6;

interface SpeechOptions {
  // in the order of preference, some of them may not be downloaded yet
  piperVoiceIds: string[];
  windowsVoice: SpeechSynthesisVoice | null;
  rate: number;
  pitch: number;
  volume: number;
  echo: number;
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

// Voices were recorded at different volumes, some are five times louder than others
function getLoudnessGain(samples: Float32Array) {
  let sum = 0;
  let peak = 0;
  for (const sample of samples) {
    sum += sample * sample;
    peak = Math.max(peak, Math.abs(sample));
  }
  const loudness = Math.sqrt(sum / samples.length);
  if (loudness === 0) return 1;
  return Math.min(TARGET_LOUDNESS / loudness, 1 / peak, MAX_GAIN);
}

// Fading noise makes the sound of a large stone hall
function createEchoEffect() {
  const { sampleRate } = audioContext;
  const length = sampleRate * ECHO_SECONDS;
  const buffer = audioContext.createBuffer(2, length, sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
    }
  }
  const effect = audioContext.createConvolver();
  effect.buffer = buffer;
  effect.connect(audioContext.destination);
  return effect;
}

let echoEffect: ConvolverNode | null = null;

function connect(source: AudioNode, target: AudioNode, volume: number) {
  const gain = audioContext.createGain();
  gain.gain.value = volume;
  source.connect(gain).connect(target);
}

function playAudio({ samples, sampleRate }: Speech, { pitch, volume, echo }: SpeechOptions) {
  const buffer = audioContext.createBuffer(1, samples.length, sampleRate);
  buffer.copyToChannel(samples, 0);

  const source = audioContext.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = pitch;

  const loudness = volume * getLoudnessGain(samples);
  connect(source, audioContext.destination, loudness * (1 - echo / 2));
  if (echo > 0) {
    echoEffect ??= createEchoEffect();
    connect(source, echoEffect, loudness * echo);
  }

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
  const { piperVoiceIds, rate, pitch } = options;

  // Raising the pitch also speeds up the playback, so the speech itself has to be slower
  const synthesize = (text: string | undefined) =>
    text && piperVoiceIds.length > 0 ? api.synthesize(piperVoiceIds, text, rate / pitch) : null;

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

function getSpeechOptions({ kind, speaker, lang }: Message, settings: Settings): SpeechOptions {
  const { rate, pitch, volume } = settings;
  const windowsVoices = getWindowsVoices(lang);
  const defaultNarrator = getDefaultNarrator(lang);
  const findWindowsVoice = (id: string) =>
    windowsVoices.find(({ voiceURI }) => voiceURI === id) ?? windowsVoices[0] ?? null;

  if (kind === 'quest') {
    const narrator = findPiperVoice(settings.questVoice, lang, defaultNarrator);
    return {
      piperVoiceIds: narrator ? [narrator.id] : [],
      windowsVoice: findWindowsVoice(settings.questVoice),
      rate: rate * NARRATOR_RATE,
      pitch,
      volume,
      echo: 0,
    };
  }

  if (settings.castNpc || settings.roles[speaker]) {
    const role = getRole(speaker, lang, settings.roles);
    return {
      piperVoiceIds: [role.voice.id, defaultNarrator.id],
      windowsVoice: findWindowsVoice(settings.voice),
      rate: rate * role.rate,
      pitch: pitch * role.pitch,
      volume,
      echo: role.echo,
    };
  }

  const voice = findPiperVoice(settings.voice, lang);
  return {
    piperVoiceIds: voice ? [voice.id] : [],
    windowsVoice: findWindowsVoice(settings.voice),
    rate,
    pitch,
    volume,
    echo: 0,
  };
}

export function speak(message: Message, settings: Settings) {
  if (!message.translation) return;

  const options = getSpeechOptions(message, settings);
  const sentences = message.translation.split('\n').flatMap(splitSentences);
  const currentSession = session;

  queue = queue.then(() => play(sentences, options, currentSession)).catch(console.error);
}
