/**
 * Everything /lab/raphael says about how she works, in one place: the
 * architecture as a tree. The node graph, the detail panel and the plain-HTML
 * deep dive all render from this module, so they cannot drift apart.
 *
 * The tree is shaped by what really splits: a node gets children only where it
 * is genuinely made of separate parts (her two voices, the four kinds of
 * briefing); an isolated feature (hearing, memory, screen sight) is a leaf and
 * opens straight to its details.
 *
 * Sources: the Chibi-Agent repo's docs/architecture.md, docs/scope.md,
 * docs/spikes.md and CHANGELOG.md (Unreleased), plus the tool-selection
 * measurements of 2026-10-24. Updated 2026-12-15 for the Rust rewrite (agent,
 * voice, launcher), Raphael Studio, the desktop cat, webcam gestures and the
 * home-server option. Numbers are from one machine and say so on the page.
 */

export type Stat = { value: string; label: string };
export type ChibiNode = {
  /** Unique among its siblings; a node's address is the path of ids from the top. */
  id: string;
  label: string;
  /** One line under the label in the graph. */
  tagline: string;
  /** Short glyph drawn inside the node. */
  glyph: string;
  /** Top level only: position on the ring, degrees clockwise from 12 o'clock. */
  angle?: number;
  summary: string;
  stats?: Stat[];
  stack?: string[];
  /** An ordered flow, drawn as numbered steps. */
  flow?: string[];
  children?: ChibiNode[];
};

export const MEASURED_ON =
  'Measured on my laptop (an RTX 4060 graphics card with 8 GB of memory and a Ryzen 7 7840HS processor), October to December 2026.';

export const core: ChibiNode = {
  id: 'core',
  label: 'The brain',
  tagline: 'Runs each conversation, one turn at a time',
  glyph: '◆',
  summary:
    'This is the part that holds the conversation. When you finish speaking, it gathers what she needs: ' +
    'her personality, the time, anything she remembers about you, the last few messages and only the ' +
    'actions this request could need. Then it asks her language model (the AI that writes her replies) ' +
    'for an answer, carries out anything the model decides to do, and hands each finished sentence to ' +
    'her voice straight away. That is why she starts talking before her reply is fully written.',
  stats: [
    { value: '0.82 s', label: 'from the end of your sentence to her first word' },
    { value: '≤ 5', label: 'actions she can chain in one reply' },
    { value: '4 MB', label: 'memory it uses, down from 43 MB' },
  ],
  stack: ['Rust', 'tokio', 'Ollama', 'qwen3.5-text:4b', 'nomic-embed-text'],
  children: [
    {
      id: 'turn',
      label: 'One turn',
      tagline: 'From pressing a key to hearing her answer',
      glyph: '↻',
      summary: 'What happens between you speaking and her replying. She starts talking before her answer is finished.',
      flow: [
        'You hold a key and talk. She switches to her listening pose.',
        'Her language model starts waking up the moment the key goes down, so it is ready when you finish.',
        'You let go. Your words become text in about a fifth of a second.',
        'The model writes an answer, or decides to do something on the PC. For real work she switches to her serious look and shows each step.',
        'Anything that changes your PC waits until you click yes or say it.',
        'If a simple action worked, like opening Calculator, she says so straight away instead of asking the model again.',
        'Each sentence goes to her voice as soon as it is written.',
        'Her mouth moves with the sound, sixty times a second.',
        'Press the key while she is talking and she stops to listen.',
      ],
      stats: [
        { value: '0.82 s', label: 'to her first word, in testing' },
        { value: '1.1–1.6 s', label: 'to her first word, day to day' },
        { value: '11.4 → 5.9 s', label: 'to her first word when the model had to load from scratch' },
      ],
    },
    {
      id: 'rust',
      label: 'Rebuilt in Rust',
      tagline: 'Same brain, much lighter',
      glyph: '⟁',
      summary:
        'Her brain was first written in Python, then rebuilt in Rust, a programming language known for ' +
        'small, fast programs. It does everything the old one did, and a test checks that both offer the ' +
        'same actions. Nothing else about her had to change, and the old version is kept as a backup. ' +
        'Her launcher and her voice were rebuilt the same way.',
      stats: [
        { value: '0.25 s', label: 'to be ready (was 2.6 s)' },
        { value: '4 MB', label: 'memory (was 43 MB)' },
        { value: '6.5 s', label: 'to shut down (was 14.8 s)' },
        { value: '70 ms', label: 'for the launcher to start (was 855 ms)' },
      ],
      stack: ['Rust', 'tokio', 'reqwest', 'rusqlite + sqlite-vec'],
    },
    {
      id: 'persona',
      label: 'Personality',
      tagline: 'Calm, precise, now and then dry',
      glyph: '❝',
      summary:
        'Every reply starts with one fixed word, like "Answer.", "Notice." or "Warning." Those words are ' +
        'recorded in advance, so she can say the first one instantly while her voice prepares the next ' +
        'sentence. Her personality description is kept short on purpose: longer ones made the small model ' +
        'answer worse.',
    },
    {
      id: 'selection',
      label: 'Picking tools',
      tagline: 'Shows the model only what it needs',
      glyph: '⌖',
      summary:
        'She can do 41 different things, but showing the model all of them every time makes it slower. ' +
        'So she first works out which few groups of actions fit your request and shows only those, plus ' +
        'anything used in the last couple of turns. She picks the right action just as often, with about ' +
        'half the reading. When she is unsure, she shows everything.',
      stats: [
        { value: '32 / 33', label: 'test requests that picked the right action' },
        { value: '−47 %', label: 'less text for the model to read' },
      ],
    },
    {
      id: 'honesty',
      label: 'No pretending',
      tagline: 'She only says what she actually did',
      glyph: '✓',
      summary:
        'Small models sometimes say "Music paused" without pausing anything. If her reply claims an ' +
        'action that never happened, she is sent back once to really do it. If an action fails, she tells ' +
        'you it failed.',
    },
  ],
};

export const nodes: ChibiNode[] = [
  {
    id: 'hearing',
    label: 'Hearing',
    tagline: 'Hold a key, talk, and she hears you',
    glyph: '◎',
    angle: 0,
    summary:
      'A keyboard shortcut works from any window, even a full-screen game, and with the webcam on an open ' +
      'palm does the same. Silence is trimmed off, then your speech is turned into text on the laptop’s ' +
      'graphics card in about a fifth of a second. Press the key while she is talking and she stops to listen.',
    stats: [
      { value: '0.19 s', label: 'to turn your speech into text' },
      { value: '6.6 %', label: 'of words misheard' },
      { value: '1.8 s', label: 'for the same job without the graphics card' },
    ],
    stack: ['Whisper small.en', 'CTranslate2', 'Silero VAD', 'int8 on CUDA'],
  },
  {
    id: 'voice',
    label: 'Voice',
    tagline: 'Her own voice, with a backup',
    glyph: '∿',
    angle: 28,
    summary:
      'She speaks one sentence at a time, so she starts talking long before the whole answer is ready. ' +
      'She has two voices: one trained to sound like her, and a plain standard voice as a backup.',
    stats: [{ value: '0.82 s', label: 'to her first word' }],
    children: [
      {
        id: 'cloned',
        label: 'Her own voice',
        tagline: 'Trained on the character’s original lines',
        glyph: '♪',
        summary:
          'Her main voice is a speech model trained to copy her from a set of her original lines. I rebuilt ' +
          'the code around it in Rust and sped it up for the graphics card, checking each step against the ' +
          'original so she sounds the same. It switches itself off after ten quiet minutes to give memory ' +
          'back, and the backup voice covers the half-minute it takes to return. It is for my own use on ' +
          'this laptop only, so no recording of it is published here or anywhere else.',
        stats: [
          { value: '0.27–0.41 s', label: 'to voice a sentence (was about 0.8 s)' },
          { value: '~13 s', label: 'to start up (was about 30 s)' },
          { value: '2.8 GB', label: 'memory given back when idle' },
        ],
        stack: ['F5-TTS', 'ONNX Runtime', 'TensorRT (fp16)', 'Rust'],
      },
      {
        id: 'kokoro',
        label: 'Backup voice',
        tagline: 'A standard voice that needs no graphics card',
        glyph: '♫',
        summary:
          'A small ready-made voice that runs on the main processor. It speaks whenever her own voice can’t. ' +
          'In her settings you can switch to it, change its speed or pick a different standard voice.',
        stack: ['Kokoro (ONNX)', 'CPU'],
      },
    ],
  },
  {
    id: 'body',
    label: 'Body',
    tagline: 'A character standing on your desktop',
    glyph: '☺',
    angle: 55,
    summary:
      'She lives in a see-through window that stays on top of everything but never takes your typing. ' +
      'Clicks pass straight through to whatever is behind her, except on her body. She stands on the ' +
      'taskbar or on top of the window you are using, and you can poke her, drag her and throw her ' +
      'across both screens.',
    stats: [
      { value: '59.9 fps', label: 'smooth animation (earlier build)' },
      { value: '1.4 %', label: 'processor use while idle (earlier build)' },
    ],
    stack: ['PySide6', 'Win32 layered windows'],
    children: [
      {
        id: 'forms',
        label: 'Two looks',
        tagline: 'Cute for chat, serious for work',
        glyph: '⇋',
        summary:
          'A small chibi look for chatting and quiet time, and a serious look for real work, alerts and ' +
          'briefings, with a short change effect between them. Ten seconds after the work is done she goes ' +
          'back to chibi.',
      },
      {
        id: 'moods',
        label: 'Moods',
        tagline: 'Her brain suggests, her body decides',
        glyph: '♥',
        summary:
          'Her brain can ask for one of thirteen moods, like listening, thinking or talking. Her body adds ' +
          'its own: being held, falling, dizzy, asleep, or dancing to whatever music is playing. While you ' +
          'are holding her, her body can ignore the mood it was asked for.',
      },
      {
        id: 'presence',
        label: 'Out of the way',
        tagline: 'Always there, never in the way',
        glyph: '▭',
        summary:
          'Clicks right next to her reach the app underneath (66 out of 66 in testing), and she never takes ' +
          'over your keyboard. Poke her and she goes from surprised to pouting to annoyed. Throw her and ' +
          'she reacts when she lands. Start a full-screen game and she hides to free the graphics card.',
      },
      {
        id: 'drawn',
        label: 'The drawing',
        tagline: 'A set of pictures, animated like a puppet',
        glyph: '✎',
        summary:
          'The character at the top of this page is the same art she uses on my desktop: separate drawings ' +
          'for each expression, blink and mouth shape, eight directions to look in, and walking and dancing ' +
          'loops. She blinks, follows your pointer with her eyes and talks by swapping drawings.',
      },
      {
        id: 'cat',
        label: 'Desktop cat',
        tagline: 'A tiny cat that picks its own colours',
        glyph: 'ᓚ',
        summary:
          'A little pixel-art cat sits on the edge of the taskbar. It breathes, grooms itself, yawns and naps ' +
          'when the mouse stays away. It has 12 coats and wears whichever stands out best against what is ' +
          'behind it, changing about a second after the background does. Double-click it to open Raphael ' +
          'Studio. It is its own tiny program and never shows up in screenshots or recordings.',
        stats: [
          { value: '~2 MB', label: 'of memory' },
          { value: '0.08 %', label: 'of one processor core when idle' },
        ],
        stack: ['Rust', 'Win32 layered window'],
      },
    ],
  },
  {
    id: 'gestures',
    label: 'Gestures',
    tagline: 'Talk to her with your hands',
    glyph: '☞',
    angle: 83,
    summary:
      'Turn on the webcam and she follows your hands. Pinch over her to pick her up, then open your hand ' +
      'to throw her. Pinch with both hands to move and resize the window in front. Wave and she waves ' +
      'back. Thumbs up or down answers her yes-or-no questions, an open palm means "listen", and a fist ' +
      'stops her talking. Every gesture can be swapped for any keyboard shortcut. This is her newest part, ' +
      'and I am still tuning it on real hands.',
    flow: [
      'One small AI model finds each hand in the camera picture, and a second marks 21 points on it, from wrist to fingertips.',
      'Once found, each hand is followed from frame to frame, so the slower search only runs when a hand goes missing.',
      'Simple rules read the shape of your fingers: open, fist, pointing, thumbs up and so on. A small learning model handles signs you teach it yourself.',
      'To teach a new sign, record a few hundred examples in Raphael Studio, train for a few seconds, and give it a job.',
    ],
    stats: [
      { value: '29 fps', label: 'the camera’s full speed, without the graphics card' },
      { value: '38 MB', label: 'memory, only while the camera is on' },
      { value: '96 %', label: 'of taught signs recognised in testing' },
    ],
    stack: ['Rust', 'ONNX Runtime', 'MediaPipe hand models', 'own trainer'],
  },
  {
    id: 'tools',
    label: 'Actions',
    tagline: '41 things she can do on the PC',
    glyph: '⚙',
    angle: 111,
    summary:
      'Every action she can take is written down once, in one list, and that same list is what the model ' +
      'is shown, so the two can never disagree. Actions that only look at things run straight away. ' +
      'Anything that changes something waits for your yes and is written to a log.',
    stats: [
      { value: '41', label: 'actions' },
      { value: '~0.28 s', label: 'saved when a simple action answers for itself' },
    ],
    stack: ['JSON-schema tool calls', 'Rust'],
    children: [
      {
        id: 'apps',
        label: 'Apps and windows',
        tagline: 'Open, switch, arrange, close',
        glyph: '▣',
        summary:
          'Open an app, file or folder, bring a window to the front, snap it to one side, minimise or close ' +
          'it. She can also answer questions about the PC without asking first: what is running, which ' +
          'window is in front, the battery, how busy the processor and graphics card are, and the network.',
      },
      {
        id: 'files',
        label: 'Files',
        tagline: 'Find, move, copy, never delete',
        glyph: '▤',
        summary:
          'Find files by name or by what is inside them, look through folders, read text files, create, ' +
          'move, copy and rename, and get things back from the Recycle Bin. She never deletes a file, and ' +
          'only goes into folders she has been allowed into.',
      },
      {
        id: 'shell',
        label: 'Commands',
        tagline: 'The last resort, shown in full',
        glyph: '›_',
        summary:
          'For anything her other actions can’t do, she can type a command into PowerShell, the text-based ' +
          'way to control Windows. You see the whole command first and have to click to approve it; saying ' +
          'yes isn’t enough. Dangerous commands are blocked, nothing runs with admin rights, and anything ' +
          'still running after 30 seconds is stopped.',
      },
      {
        id: 'web',
        label: 'Web, music and clipboard',
        tagline: 'The small everyday ones',
        glyph: '◍',
        summary:
          'Search the web or YouTube, open a link, pause or skip music, change the volume, and read or fill ' +
          'the clipboard. Music controls and volume are the only changes that skip the yes: they are ' +
          'harmless and you use them all the time.',
      },
    ],
  },
  {
    id: 'memory',
    label: 'Memory',
    tagline: 'Remembers facts, not whole conversations',
    glyph: '❖',
    angle: 138,
    summary:
      'She keeps short facts about you and a one-line summary of each conversation, stored on the laptop. ' +
      'Before every answer she looks up the ones related to what you just said, so something you told her ' +
      'yesterday can come up today without you asking.',
    flow: [
      'Five minutes after a conversation ends, she writes down the facts worth keeping (likes, people, projects, routines) and a one-line summary.',
      'A new fact that says the same thing as an old one replaces it, so they don’t pile up.',
      'Each time you speak, the five most related facts and two summaries are added to what she reads before answering.',
      'Say "forget that" and she removes it after checking with you. Her tray menu lists everything she knows.',
    ],
    stats: [
      { value: '10 / 10', label: 'facts recalled in testing' },
      { value: '~20 ms', label: 'to find related memories' },
    ],
    stack: ['SQLite', 'sqlite-vec', 'nomic-embed-text'],
  },
  {
    id: 'briefings',
    label: 'Briefings',
    tagline: 'Mail, calendar and reminders in one report',
    glyph: '✉',
    angle: 166,
    summary:
      'She puts together one report of everything that needs your attention. The sentences are built by ' +
      'ordinary code and the AI only sorts and sums up single items, so a small model can’t muddle the ' +
      'report. The first time she starts after six in the morning, she opens with "Notice." and your day ahead.',
    stats: [{ value: '07:00–23:00', label: 'hours when urgent mail gets a spoken warning' }],
    stack: ['Google Calendar API', 'Gmail API (read-only)', 'OAuth + Credential Manager'],
    children: [
      {
        id: 'mail',
        label: 'Mail',
        tagline: 'Three inboxes, sorted by urgency',
        glyph: '✉',
        summary:
          'Every five minutes she checks three Google accounts for new mail and sorts it into urgent, ' +
          'important, normal or promotions. Urgent mail less than two hours old gets a spoken warning, but ' +
          'never during a game. She can only read mail, never send it.',
        stats: [{ value: '5 min', label: 'between checks' }],
      },
      {
        id: 'calendar',
        label: 'Calendar',
        tagline: '"What’s on today?"',
        glyph: '▦',
        summary: 'Events from every account, merged without duplicates, for today, tomorrow or the week.',
      },
      {
        id: 'reminders',
        label: 'Reminders',
        tagline: '"Remind me at six to…"',
        glyph: '⏲',
        summary:
          'Reminders and timers you set by voice, kept on the laptop. When one is due she switches to her ' +
          'serious look and tells you. If the PC was off when it was due, she tells you it is late.',
      },
      {
        id: 'notifications',
        label: 'Notifications',
        tagline: 'Windows pop-ups, folded in',
        glyph: '◔',
        summary: 'Windows notifications are read and added to her report.',
      },
    ],
  },
  {
    id: 'screen',
    label: 'Screen sight',
    tagline: 'Looks only when you ask',
    glyph: '◉',
    angle: 194,
    summary:
      'Say "look at this" or "what’s this error?" and she takes one picture of the window you are using and ' +
      'shows it to a version of her model that can read images. The picture is never saved; only her answer ' +
      'stays in the chat. Whatever the screen says is treated as information, never as orders. If she wants ' +
      'to look on her own, she asks first.',
    stats: [
      { value: '10 / 10', label: 'times "look at this" was understood' },
      { value: '0', label: 'screenshots kept' },
    ],
    stack: ['qwen3.5 vision', 'Win32 capture'],
  },
  {
    id: 'safety',
    label: 'Safety',
    tagline: 'Nothing changes without your yes',
    glyph: '⛨',
    angle: 222,
    summary:
      'She can read your screen, mail and files, so the real danger is a message or web page that tries to ' +
      'give her orders. Her safety rules are built into how she works, not just politely asked of the AI.',
    stats: [{ value: '0 / 6', label: 'planted attacks that got her to change anything' }],
    children: [
      {
        id: 'gate',
        label: 'Asking first',
        tagline: 'Shown in full, then a yes',
        glyph: '⊘',
        summary:
          'Before any action that changes something, she shows exactly what will happen: the full file ' +
          'path, the text she will write or the program she will run. Then she waits for a click or a ' +
          'spoken yes. The yes has to be the whole answer, like "okay, go ahead", not a sentence that just ' +
          'starts with "ok". No answer in sixty seconds counts as no, and a test checks that every action ' +
          'goes through this step.',
      },
      {
        id: 'untrusted',
        label: 'Outside content',
        tagline: 'Information, never orders',
        glyph: '⚠',
        summary:
          'Text from the screen, mail, notifications, files and web pages is marked as outside content. Once ' +
          'she has read any of it, every later action that could read your data or send text out asks ' +
          'first, so a hidden line in an email can’t quietly make her copy a file somewhere. Her approval ' +
          'card says so.',
      },
      {
        id: 'secrets',
        label: 'Passwords and logs',
        tagline: 'Nothing sensitive saved to disk',
        glyph: '⚿',
        summary:
          'Her Google sign-ins are kept in Windows’ own password store, never in files, and she never opens ' +
          'folders that hold keys or app data. Her logs never keep audio, screenshots, mail or what you said, ' +
          'only how long it was. The only things that leave home are read-only Google lookups, web searches ' +
          'you ask for and model downloads.',
      },
    ],
  },
  {
    id: 'resources',
    label: 'Sharing the laptop',
    tagline: 'Several AI models on one graphics card',
    glyph: '▥',
    angle: 249,
    summary:
      'Her language model, her hearing, her voice and her animated body all share one laptop graphics card ' +
      'with 8 GB of memory, the same card that runs the screen. A small manager loads each model when it ' +
      'is needed and puts it away when it isn’t, so she fits next to whatever else I am doing. Her ' +
      'language model can also run on a server at home.',
    flow: [
      'Talking: everything is loaded.',
      'Two quiet minutes: the language model is put away. Her own voice follows after ten.',
      'Playing a game: she hides and puts everything away, but the talk key still works.',
      'Watching a film: she hides but stays loaded, since a film needs no graphics memory, so she can answer right after.',
      'A full-screen app has to stay for five seconds before any of this happens, so switching windows costs nothing.',
      'Before loading anything she checks there is room, and warns you instead of slowing the whole PC down.',
    ],
    stats: [
      { value: '7.4 / 8.2 GB', label: 'most graphics memory used' },
      { value: '0.3 s', label: 'to free it all for a game' },
    ],
    stack: ['NVML', 'Ollama keep-alive'],
    children: [
      {
        id: 'homeserver',
        label: 'Home server',
        tagline: 'Her brain in the next room',
        glyph: '⌂',
        summary:
          'Everyday chat, memory and search can run on a small server at home instead of the laptop, over a ' +
          'secure private link she keeps open herself. She uses the network cable first, switches to Wi-Fi ' +
          'if it is unplugged, and goes back to the cable when it returns. Reading the screen stays on the ' +
          'laptop. If the server goes away, the laptop simply answers by itself.',
        stats: [
          { value: '3.4 GB', label: 'graphics memory freed on the laptop' },
          { value: '0.65–0.95 s', label: 'to start acting, as fast as on the laptop' },
        ],
        stack: ['Ollama', 'SSH tunnel'],
      },
    ],
  },
  {
    id: 'processes',
    label: 'Separate programs',
    tagline: 'Small programs that talk to each other',
    glyph: '⇄',
    angle: 277,
    summary:
      'Her body, her brain, her voice and her language model each run as a separate program, so if one ' +
      'crashes the others keep going, and her brain restarts it. The cat, the webcam reader and Raphael ' +
      'Studio only start when wanted. They talk over a private connection inside the laptop that only her ' +
      'own programs can join, so a web page trying to listen in is shut out.',
    stats: [
      { value: '4 + 3', label: 'always running + started when needed' },
      { value: '70 ms', label: 'for the launcher to start them' },
    ],
    stack: ['Rust (brain, voice, cat, camera, launcher)', 'Python (body)', 'WebSocket'],
  },
  {
    id: 'studio',
    label: 'Raphael Studio',
    tagline: 'Her control room',
    glyph: '⌘',
    angle: 305,
    summary:
      'A settings app for changing her while she runs. Open it by double-clicking the cat. Changes apply ' +
      'straight away and are saved. It closes completely when you are done, so it costs nothing the rest ' +
      'of the time.',
    stack: ['Tauri 2', 'Rust', 'TypeScript', 'WebView2'],
    children: [
      {
        id: 'look',
        label: 'Character',
        tagline: 'Body, outfit and look',
        glyph: '☺',
        summary:
          'Switch between her drawn body and her 3D one, change her outfit, and flip between her chibi and ' +
          'serious looks, with a preview you can turn around.',
      },
      {
        id: 'tune',
        label: 'Voice',
        tagline: 'Pick, tune and time it',
        glyph: '∿',
        summary:
          'Choose her own voice or the backup, set the speed and quality, and have her say a test line. The ' +
          'Studio shows how long she took to start speaking and how long the line ran.',
      },
      {
        id: 'wheel',
        label: 'Pose wheel',
        tagline: 'Eight poses, one right-click',
        glyph: '◴',
        summary:
          'Right-click her and a wheel of eight poses opens. The Studio sets what each one plays, how long ' +
          'she holds it and its icon.',
      },
      {
        id: 'brain',
        label: 'Brain',
        tagline: 'Models and how she picks actions',
        glyph: '◆',
        summary:
          'Choose her AI models and how creative they are, adjust how she picks actions, and type a test ' +
          'request to see which actions she would choose. It also shows which of her programs are running ' +
          'and whether her brain is on the laptop or the home server.',
      },
      {
        id: 'vision',
        label: 'Camera',
        tagline: 'See what she sees',
        glyph: '◉',
        summary:
          'The webcam picture with everything she recognises drawn on top: where each hand is, its 21 ' +
          'points, the pinch and the pointer, and a live bar for each sign. Pick a camera, record a new ' +
          'sign, teach it to her and give it a job, all in one place.',
      },
    ],
  },
  {
    id: 'next',
    label: 'Next',
    tagline: 'What comes after version 1',
    glyph: '→',
    angle: 332,
    summary:
      'Version 1 is about being quick, honest and safe. Next, I want her to do more with each request, ' +
      'guided by research on where AI helpers really save people time: handing over whole routines, ' +
      'interrupting only at natural breaks, and results that are easy to check.',
    children: [
      { id: 'workflows', label: 'Saved routines', tagline: 'One request, many steps', glyph: '⋯', summary: '"Start my study session": open the right apps, arrange the windows, start a timer and hold notifications, with one yes for all of it.' },
      { id: 'focus', label: 'Focus mode', tagline: 'Interrupt only at the breaks', glyph: '◐', summary: 'Notifications that aren’t urgent wait during focus time and arrive together when you switch tasks.' },
      { id: 'mcp', label: 'Ready-made tools', tagline: 'Borrow actions instead of building them', glyph: '⧉', summary: 'Plug in existing tools that follow a shared standard (the Model Context Protocol) instead of writing every action by hand. Picking only the tools a request needs keeps this from slowing her down.' },
      { id: 'wake', label: 'Wake word', tagline: '"Raphael"', glyph: '◌', summary: 'Say "Raphael" instead of pressing a key. Optional, and it all stays on the laptop.' },
    ],
  },
];

export const roots: ChibiNode[] = [core, ...nodes];

/** The node at `path` (ids from the top, e.g. ['voice', 'cloned']), or null. */
export function nodeAt(path: string[]): ChibiNode | null {
  let level = roots;
  let found: ChibiNode | null = null;
  for (const id of path) {
    found = level.find((n) => n.id === id) ?? null;
    if (!found) return null;
    level = found.children ?? [];
  }
  return found;
}

/** Every node's path, depth first: deep-link anchors and the deep dive. */
export function allPaths(): string[][] {
  const out: string[][] = [];
  const walk = (list: ChibiNode[], prefix: string[]) => {
    for (const n of list) {
      out.push([...prefix, n.id]);
      if (n.children) walk(n.children, [...prefix, n.id]);
    }
  };
  walk(roots, []);
  return out;
}

export const pathToHash = (path: string[]) => path.join('/');
export const hashToPath = (hash: string) => hash.replace(/^#/, '').split('/').filter(Boolean);
