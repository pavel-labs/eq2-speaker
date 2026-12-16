/** Interface languages. A key missing from en or pl fails the type check */
const ru = {
  quest: '▶ Квест', soundOn: 'Звук вкл', soundOff: 'Звук выкл', settings: 'Настройки', ready: 'Готово', close: 'Закрыть',
  empty: 'Реплики NPC появятся здесь сами. Чтобы прочитать квест, откройте его в игре и нажмите «▶ Квест».',
  repeat: 'Повторить', noTranslation: 'Без перевода', questTitle: 'Квест', newQuestTitle: 'Новый квест',

  languages: 'Языки', targetLang: 'Переводить на', uiLang: 'Язык интерфейса',
  bigModel: 'Для этого языка встроенная модель весит около 630 МБ и работает медленнее, чем для русского.',
  game: 'Игра', folder: 'Папка EverQuest II', choose: 'Выбрать...',
  speakNpc: 'Озвучивать реплики NPC', nearby: 'Показывать реплики всех NPC рядом, а не только обращённые ко мне',
  quests: 'Квесты', journal: 'Журнал квестов', offer: 'Окно нового квеста',
  select: 'Выделить на экране', reselect: 'Выбрать заново', remove: 'Убрать',
  regionHint: 'Откройте нужное окно в игре и обведите его текст. Не двигайте это окно после выбора.',
  autoQuest: 'Новый квест переводить и озвучивать сразу, один раз',
  autoInterval: 'Проверять экран каждые', seconds: '{n} с', forget: 'Забыть прочитанные квесты',
  translation: 'Перевод', engine: 'Переводчик', engineLocal: 'Встроенный: быстрый', engineOllama: 'Ollama: точнее, но медленнее',
  model: 'Модель', gpu: 'Использовать видеокарту (может замедлить игру, если мало видеопамяти)', download: 'Скачать модель',
  ollamaHint: 'Сначала установите программу Ollama с сайта ollama.com. Пока она не готова, работает встроенный перевод.',
  voice: 'Голос', npcVoice: 'Голос NPC', questVoice: 'Голос квестов', firstVoice: 'Первый доступный', sameVoice: 'Как у NPC',
  noVoice: 'Нет голоса для этого языка', rate: 'Скорость', pitch: 'Высота', volume: 'Громкость',
  varyNpc: 'Разная высота голоса у разных NPC', test: 'Перевести тестовую фразу',
  view: 'Вид', fontSize: 'Размер текста', opacity: 'Непрозрачность', showOriginal: 'Показывать английский текст',
  hotkeys: 'Горячие клавиши', keyQuest: 'Прочитать квест', keySkip: 'Прервать речь', keyLock: 'Закрепить окно',
  keyHide: 'Скрыть окно', pressKeys: 'Нажмите сочетание...',
  corrections: 'Исправления перевода', correctionsHint: 'По одному на строку: неверное слово = правильное слово',
  reset: 'Сбросить настройки', regionTip: 'Обведите мышью текст квеста. Esc: отмена',

  stChooseFolder: 'Выберите папку EverQuest II в настройках', stWatching: 'Слежу: {file}',
  stNoLog: 'Лог не найден. Введите /log в игре', stLogError: 'Не удалось прочитать лог: {error}',
  stReading: 'Читаю квест...', stDone: 'Готово', stNoText: 'Текст не найден. Откройте квест или выберите область заново',
  stQuestError: 'Не удалось прочитать квест: {error}', stAutoError: 'Автоперевод квестов: {error}',
  stOverlap: 'Окно программы закрывает область нового квеста, сдвиньте его', stForgotten: 'Список прочитанных квестов очищен',
  stKeysBusy: 'Клавиши заняты: {keys}', stError: 'Ошибка: {error}', stTranslateError: 'Ошибка перевода: {error}',
  stLoading: 'Загружаю модель перевода...', stDownloading: 'Скачиваю модель: {file} {n}%', stReady: 'Переводчик готов',
  stLoadingOllama: 'Загружаю модель Ollama...', stReadyOllama: 'Переводчик готов: Ollama',
  stFallback: 'Встроенный перевод: {error}', stPullError: 'Не удалось скачать модель: {error}',
  errScreen: 'не удалось снять экран', errModel: 'модель не загрузилась ({error})', errOllamaOff: 'Ollama не запущена',
  errOllamaSlow: 'Ollama отвечает слишком долго', errOllamaNoModel: 'модель Ollama не скачана',
  errOllama: 'ошибка Ollama {code}', errOllamaEmpty: 'Ollama вернула пустой ответ', errPullCut: 'загрузка прервалась',
};

export type Key = keyof typeof ru;
type Dict = Record<Key, string>;

const en: Dict = {
  quest: '▶ Quest', soundOn: 'Sound on', soundOff: 'Sound off', settings: 'Settings', ready: 'Done', close: 'Close',
  empty: 'NPC lines will appear here automatically. To read a quest, open it in the game and click "▶ Quest".',
  repeat: 'Repeat', noTranslation: 'Not translated', questTitle: 'Quest', newQuestTitle: 'New quest',

  languages: 'Languages', targetLang: 'Translate into', uiLang: 'Interface language',
  bigModel: 'The built-in model for this language is about 630 MB and slower than the Russian one.',
  game: 'Game', folder: 'EverQuest II folder', choose: 'Choose...',
  speakNpc: 'Read NPC lines aloud', nearby: 'Show lines from all nearby NPCs, not only those speaking to me',
  quests: 'Quests', journal: 'Quest journal', offer: 'New quest window',
  select: 'Select on screen', reselect: 'Select again', remove: 'Remove',
  regionHint: 'Open the window in the game and draw a box around its text. Do not move that window afterwards.',
  autoQuest: 'Translate and read new quests automatically, once',
  autoInterval: 'Check the screen every', seconds: '{n} s', forget: 'Forget quests already read',
  translation: 'Translation', engine: 'Translator', engineLocal: 'Built-in: fast', engineOllama: 'Ollama: more accurate, slower',
  model: 'Model', gpu: 'Use the graphics card (may slow the game down if video memory is short)', download: 'Download model',
  ollamaHint: 'Install Ollama from ollama.com first. Until it is ready, the built-in translator is used.',
  voice: 'Voice', npcVoice: 'NPC voice', questVoice: 'Quest voice', firstVoice: 'First available', sameVoice: 'Same as NPC',
  noVoice: 'No voice for this language', rate: 'Speed', pitch: 'Pitch', volume: 'Volume',
  varyNpc: 'Different pitch for different NPCs', test: 'Translate a test phrase',
  view: 'Appearance', fontSize: 'Text size', opacity: 'Opacity', showOriginal: 'Show the English text',
  hotkeys: 'Hotkeys', keyQuest: 'Read quest', keySkip: 'Stop speaking', keyLock: 'Lock window',
  keyHide: 'Hide window', pressKeys: 'Press a shortcut...',
  corrections: 'Translation corrections', correctionsHint: 'One per line: wrong word = right word',
  reset: 'Reset settings', regionTip: 'Draw a box around the quest text. Esc: cancel',

  stChooseFolder: 'Choose the EverQuest II folder in the settings', stWatching: 'Watching: {file}',
  stNoLog: 'Log not found. Type /log in the game', stLogError: 'Could not read the log: {error}',
  stReading: 'Reading the quest...', stDone: 'Done', stNoText: 'No text found. Open a quest or select the area again',
  stQuestError: 'Could not read the quest: {error}', stAutoError: 'Automatic quest reading: {error}',
  stOverlap: 'This window covers the new quest area, please move it', stForgotten: 'List of read quests cleared',
  stKeysBusy: 'Shortcuts already in use: {keys}', stError: 'Error: {error}', stTranslateError: 'Translation error: {error}',
  stLoading: 'Loading the translation model...', stDownloading: 'Downloading model: {file} {n}%', stReady: 'Translator ready',
  stLoadingOllama: 'Loading the Ollama model...', stReadyOllama: 'Translator ready: Ollama',
  stFallback: 'Built-in translation: {error}', stPullError: 'Could not download the model: {error}',
  errScreen: 'could not capture the screen', errModel: 'the model did not load ({error})', errOllamaOff: 'Ollama is not running',
  errOllamaSlow: 'Ollama took too long to answer', errOllamaNoModel: 'the Ollama model is not downloaded',
  errOllama: 'Ollama error {code}', errOllamaEmpty: 'Ollama returned an empty answer', errPullCut: 'the download was interrupted',
};

const pl: Dict = {
  quest: '▶ Zadanie', soundOn: 'Dźwięk wł.', soundOff: 'Dźwięk wył.', settings: 'Ustawienia', ready: 'Gotowe', close: 'Zamknij',
  empty: 'Kwestie NPC pojawią się tutaj same. Aby odczytać zadanie, otwórz je w grze i kliknij „▶ Zadanie”.',
  repeat: 'Powtórz', noTranslation: 'Bez tłumaczenia', questTitle: 'Zadanie', newQuestTitle: 'Nowe zadanie',

  languages: 'Języki', targetLang: 'Tłumacz na', uiLang: 'Język interfejsu',
  bigModel: 'Wbudowany model dla tego języka zajmuje około 630 MB i działa wolniej niż rosyjski.',
  game: 'Gra', folder: 'Folder EverQuest II', choose: 'Wybierz...',
  speakNpc: 'Czytaj na głos kwestie NPC', nearby: 'Pokazuj kwestie wszystkich NPC w pobliżu, nie tylko skierowane do mnie',
  quests: 'Zadania', journal: 'Dziennik zadań', offer: 'Okno nowego zadania',
  select: 'Zaznacz na ekranie', reselect: 'Zaznacz ponownie', remove: 'Usuń',
  regionHint: 'Otwórz odpowiednie okno w grze i zaznacz jego tekst. Potem nie przesuwaj tego okna.',
  autoQuest: 'Nowe zadanie tłumacz i czytaj od razu, jeden raz',
  autoInterval: 'Sprawdzaj ekran co', seconds: '{n} s', forget: 'Zapomnij przeczytane zadania',
  translation: 'Tłumaczenie', engine: 'Tłumacz', engineLocal: 'Wbudowany: szybki', engineOllama: 'Ollama: dokładniejszy, ale wolniejszy',
  model: 'Model', gpu: 'Używaj karty graficznej (może spowolnić grę, jeśli brakuje pamięci wideo)', download: 'Pobierz model',
  ollamaHint: 'Najpierw zainstaluj program Ollama ze strony ollama.com. Dopóki nie jest gotowy, działa wbudowany tłumacz.',
  voice: 'Głos', npcVoice: 'Głos NPC', questVoice: 'Głos zadań', firstVoice: 'Pierwszy dostępny', sameVoice: 'Taki jak NPC',
  noVoice: 'Brak głosu dla tego języka', rate: 'Szybkość', pitch: 'Wysokość', volume: 'Głośność',
  varyNpc: 'Różna wysokość głosu dla różnych NPC', test: 'Przetłumacz zdanie testowe',
  view: 'Wygląd', fontSize: 'Rozmiar tekstu', opacity: 'Krycie', showOriginal: 'Pokazuj tekst angielski',
  hotkeys: 'Skróty klawiszowe', keyQuest: 'Przeczytaj zadanie', keySkip: 'Przerwij czytanie', keyLock: 'Zablokuj okno',
  keyHide: 'Ukryj okno', pressKeys: 'Naciśnij skrót...',
  corrections: 'Poprawki tłumaczenia', correctionsHint: 'Po jednej w wierszu: złe słowo = dobre słowo',
  reset: 'Przywróć ustawienia domyślne', regionTip: 'Zaznacz myszą tekst zadania. Esc: anuluj',

  stChooseFolder: 'Wybierz folder EverQuest II w ustawieniach', stWatching: 'Śledzę: {file}',
  stNoLog: 'Nie znaleziono logu. Wpisz /log w grze', stLogError: 'Nie udało się odczytać logu: {error}',
  stReading: 'Czytam zadanie...', stDone: 'Gotowe', stNoText: 'Nie znaleziono tekstu. Otwórz zadanie lub zaznacz obszar ponownie',
  stQuestError: 'Nie udało się odczytać zadania: {error}', stAutoError: 'Automatyczne czytanie zadań: {error}',
  stOverlap: 'To okno zasłania obszar nowego zadania, przesuń je', stForgotten: 'Wyczyszczono listę przeczytanych zadań',
  stKeysBusy: 'Zajęte skróty: {keys}', stError: 'Błąd: {error}', stTranslateError: 'Błąd tłumaczenia: {error}',
  stLoading: 'Wczytuję model tłumaczenia...', stDownloading: 'Pobieram model: {file} {n}%', stReady: 'Tłumacz gotowy',
  stLoadingOllama: 'Wczytuję model Ollama...', stReadyOllama: 'Tłumacz gotowy: Ollama',
  stFallback: 'Wbudowane tłumaczenie: {error}', stPullError: 'Nie udało się pobrać modelu: {error}',
  errScreen: 'nie udało się przechwycić ekranu', errModel: 'model się nie wczytał ({error})', errOllamaOff: 'Ollama nie jest uruchomiona',
  errOllamaSlow: 'Ollama odpowiada zbyt długo', errOllamaNoModel: 'model Ollama nie jest pobrany',
  errOllama: 'błąd Ollama {code}', errOllamaEmpty: 'Ollama zwróciła pustą odpowiedź', errPullCut: 'pobieranie zostało przerwane',
};

const DICTS = { ru, en, pl };
export type UiLang = keyof typeof DICTS;
export const UI_LANGS: Record<UiLang, string> = { ru: 'Русский', en: 'English', pl: 'Polski' };

export type Vars = Record<string, string | number>;
export type T = (key: Key, vars?: Vars) => string;

export const makeT = (lang: UiLang): T => (key, vars = {}) =>
  DICTS[lang][key].replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? ''));

/** An error shown to the user in their interface language */
export class AppError extends Error {
  constructor(readonly key: Key, readonly vars?: Vars) {
    super(makeT('en')(key, vars));
  }
}

export const errorText = (e: unknown, t: T): string =>
  e instanceof AppError ? t(e.key, e.vars) : e instanceof Error ? e.message : String(e);
