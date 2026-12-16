const $ = (id) => document.getElementById(id);
const MAX_MESSAGES = 50;
const synth = window.speechSynthesis;
const speaking = new Set(); // держим ссылки, иначе Chromium может потерять onend
let settings;

const ruVoices = () => synth.getVoices().filter((v) => v.lang.toLowerCase().startsWith('ru'));

function fillVoices() {
  const voices = ruVoices();
  const options = voices.map((v) => new Option(v.name, v.voiceURI));
  $('voice').replaceChildren(...(options.length ? options : [new Option('Русский голос не установлен', '')]));
  $('voice').disabled = !options.length;
  if (voices.some((v) => v.voiceURI === settings.voice)) $('voice').value = settings.voice;
}

function speak(text) {
  const voices = ruVoices();
  if (settings.muted || !voices.length) return;
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voices.find((v) => v.voiceURI === settings.voice) ?? voices[0];
  u.lang = u.voice.lang;
  u.rate = settings.rate;
  u.onend = u.onerror = () => speaking.delete(u);
  speaking.add(u);
  synth.speak(u);
}

function skip() {
  synth.cancel();
  speaking.clear();
}

function addMessage({ speaker, text, ru }) {
  $('empty')?.remove();
  const item = document.createElement('article');
  for (const [cls, value] of [['who', speaker], ['ru', ru ?? text], ['en', ru ? text : 'Без перевода']]) {
    const div = document.createElement('div');
    div.className = cls;
    div.textContent = value;
    item.append(div);
  }
  $('log').append(item);
  while ($('log').children.length > MAX_MESSAGES) $('log').firstElementChild.remove();
  if (!$('log').hidden) item.scrollIntoView({ block: 'end' });
  if (ru) speak(ru);
}

function showSettings(open) {
  $('settings').hidden = !open;
  $('log').hidden = open;
  $('toggle').textContent = open ? 'Готово' : 'Настройки';
  $('toggle').setAttribute('aria-expanded', open);
  if (!open) $('log').lastElementChild?.scrollIntoView({ block: 'end' });
}

function update(patch) {
  Object.assign(settings, patch);
  window.eq2.set(patch);
  render();
}

function render() {
  document.documentElement.style.setProperty('--size', `${settings.fontSize}px`);
  $('mute').textContent = settings.muted ? 'Звук выкл' : 'Звук вкл';
  $('mute').setAttribute('aria-pressed', settings.muted);
  $('folder').textContent = settings.folder || 'Выбрать...';
  $('folder').title = settings.folder;
}

async function start() {
  const init = await window.eq2.init();
  settings = init.settings;
  $('status').textContent = init.status;

  for (const id of ['rate', 'fontSize', 'opacity']) {
    $(id).value = settings[id];
    $(id).oninput = () => update({ [id]: Number($(id).value) });
  }
  $('nearby').checked = settings.nearby;
  $('nearby').onchange = () => update({ nearby: $('nearby').checked });
  $('voice').onchange = () => update({ voice: $('voice').value });
  $('mute').onclick = () => {
    if (!settings.muted) skip();
    update({ muted: !settings.muted });
  };
  $('toggle').onclick = () => showSettings($('settings').hidden);
  $('folder').onclick = async () => {
    settings.folder = await window.eq2.chooseFolder();
    render();
  };
  $('test').onclick = () => {
    showSettings(false);
    window.eq2.test();
  };
  $('quit').onclick = () => window.eq2.quit();

  synth.onvoiceschanged = fillVoices;
  fillVoices();
  render();
  if (!settings.folder) showSettings(true);

  window.eq2.onMessage(addMessage);
  window.eq2.onStatus((text) => ($('status').textContent = text));
  window.eq2.onSkip(skip);
  window.eq2.onClickThrough((on) => document.body.classList.toggle('locked', on));
}

start();
