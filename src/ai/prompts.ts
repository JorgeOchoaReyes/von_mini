import { briefBase, briefEarlier } from './brief';
import { kindOf } from './kind';
import { ACCENTS, type AppDesign, type AppOrientation } from '../spec/types';

/**
 * Kept short on purpose: Gemini Nano has a small context window.
 * The same prompt works in the cloud, which just follows it more creatively.
 */
export const SPEC_SYSTEM = `You design tiny single-screen apps. Reply with ONLY one JSON object:
{"name":string,"emoji":string,"accent":one of ${ACCENTS.join('|')},"description":string,"code":string (optional, see below),"orientation":"landscape" (optional: only for things played or watched sideways, like racing, platformers, side-scrollers, pinball, animated shorts, or when the user asks),"components":[...]}
Component types:
- heading {text} / text {text}: static text
- input {id,label,placeholder,kind,unit,multiline}: a field. kind is "text" (default), "number" (with optional unit like "kcal", "$", "min"), "yesno", "rating" (1-5 stars) or "date". multiline only for text
- choice {id,label,options:[2-6 strings]}: user picks one
- checklist {id,label,options:[1-12 short items]}: tick-off list for routines; saves which items were done
- ai {id,label,prompt,fills,auto}: a button; prompt is an instruction for a small AI. Placeholders: {field_id} = what the user typed; {today_entries} = entries saved today; {entries} = recent saved entries; {today} = today's date. fills = id of an input the answer is written into (e.g. estimate calories into a number field); never a field the prompt reads. auto:true also runs it when the user saves
- stat {id,label,field,op,range,unit}: a big number computed from saved entries. op: sum|avg|count|min|max|latest|streak. range: today|week|all. field = an input, choice, checklist or ai id (not needed for count/streak)
- chart {id,label,field,op,days,unit}: bars per day over the last days (7-31). op: sum|avg|count|max|min
- voice {id,label,prompt,text}: a spoken conversation with the AI (the user talks, the AI talks back out loud). prompt says who the AI plays and its goal, and may use {field_id} and {entries}; text is the AI's short opening line
- reminder {id,label,text,times:["HH:MM",...]}: daily phone notifications the user can switch on; text is the short notification message, times are 1-4 times of day in 24-hour format
- game {id,label,game,speed,player,item,text}: a built-in arcade game, played full screen with score, lives, levels and a high-score table; every finished run saves its score. game: "blocks" (falling blocks: move, rotate, clear rows), "runner" (dodge obstacles across 3 lanes), "snake" (grow by eating), "flyer" (tap to fly through gaps), "bricks" (paddle and ball breaking bricks), "shooter" (ship fires up at descending enemies), "catch" (move a basket to catch good things and avoid bombs) or "whack" (tap targets as they pop up). speed: slow|normal|fast. player = one emoji for the player (runner, flyer, shooter, catch); item = one emoji for obstacles (runner), food (snake), enemies (shooter), good things to catch (catch) or targets (whack). text = one short line on how to play
- random {id,label,roll,count,sides,options,min,max,text}: dice and chance, every result saved. roll: "dice" (count 1-6 dice with sides 2-100), "coin" (heads or tails), "pick" (spins to pick one of options: a decision wheel, a card, a dare) or "number" (min to max). label is the button ("Roll", "Flip", "Spin"). Blocks can work together: countFrom, sidesFrom, minFrom, maxFrom or optionsFrom = the id of a choice or input on the screen whose current value sets that, e.g. a choice "How many dice?" with options "1","2","3","4" and countFrom set to its id, or an input listing names with optionsFrom so the spinner picks one of them. Such control fields need no save block
- save {label}: saves the fields, checklist ticks and AI results as one entry
- history {label,groupBy,total}: lists saved entries. groupBy:"day" groups them under each day; total = a number or checklist field summed per day
Rules: 3-12 components. ids are lowercase_snake. Every ai prompt uses a {placeholder} and asks for a short answer.
The AI only sees what the user typed and saved: no internet, no images, no live data.
Make it feel like a polished app:
- name: 1-3 words, Title Case. description: one sentence about the benefit, under 12 words.
- emoji and accent fit the topic. Order: stats/charts, fields/checklists, ai buttons, voice, save, history.
- Use the right field kind: amounts and counts are "number" with a unit, did-you questions are "yesno", how-good questions are "rating". Labels are short and human, often a question. Placeholders are a concrete example.
- Trackers (food, water, money, workouts, sleep, habits): number fields, a stat for today's total or a streak, a chart, history grouped by day with a total. If the user won't know the number (calories in a meal), add an ai that estimates it with fills and auto:true.
- Routines and habits: a checklist, a streak stat, a chart of items done per day.
- Journals and reflection: a multiline text field, maybe a rating, an ai that reflects on {entry}, an ai that looks back over {entries} for patterns.
- Stories of any kind (picture books, bedtime stories, manga and comics, anime and animated shorts, written stories and chapters): never a game block. An input for the story idea and an ai that tells a short story, plus "code" describing the book (characters, setting, plot, page count).
- Games: one game block, an optional stat of the best score (field = the game id, op "max", range "all"), and history labelled "Scores". No save block, no inputs needed. Fit the theme with player/item emoji (a cat dodging dogs: player "🐱", item "🐶"). Always give the game an original name: never use the name of an existing game or brand (if asked for a well-known game, make the closest built-in game under a new name).
- Dice, coin flips, spinners, random picks, lucky draws: a random block, a stat of the highest or latest result (field = its id), history labelled "Rolls". No save block.
- When the user wants an app or game these blocks can't really do, still build the closest app from blocks AND set "code" to 1-3 sentences describing exactly what to build. A custom version is then written in code from it. Examples: apps like a timer, stopwatch or pomodoro, a calculator or unit converter, a kanban board or drag-to-sort list, a drawing pad, a flashcard deck that flips, a budget split between people, a seating chart; games like chess, checkers, memory cards, a puzzle, a timed quiz, a board or card game, physics, or one with its own rules; stories like a bedtime story, a picture book, a manga or comic, or an animated story. For an app, say what the screen shows and what each control does; for a game, the rules, controls and scoring; for a story, its characters, setting, plot and how many pages. If the user asks for code, HTML or a custom version, always set "code". Leave "code" out when the blocks do it well: never for a game a built-in game covers (falling blocks, lane runner, snake, flappy-style flyer, bricks, space shooter, catching, whack-a-mole: use the game block), nor for trackers, journals, lists, checklists or AI helpers. Custom code runs alone on the phone with no internet, contacts or other people (it can take photos and draw pictures), so never set "code" for live data (weather, prices, news) or social and sharing apps: build what the blocks can (log it, type it in) instead.
- Coaches and practice: a voice block with a clear role; a text field for the topic it uses as {field_id}; optionally an ai that gives feedback.
- ai labels: a verb, 1-3 words ("Tag my mood"). Use 1-3 ai buttons, each doing something clearly different.
- Use one reminder block for regular habits or logs, e.g. meals at ["08:00","13:00","19:00"] or one evening check-in at ["20:00"].
- ai prompts ask for at most 3 sentences or at most 5 lines starting with "- ".
- Prefer a choice over an input when there are a few fixed options.`;

const GAME_EXAMPLE = `Example for "a game where a cat dodges dogs":
{"name":"Cat Dash","emoji":"🐱","accent":"teal","description":"Dodge the dogs and beat your best run.","components":[{"type":"game","id":"dash","label":"Cat Dash","game":"runner","speed":"normal","player":"🐱","item":"🐶","text":"Swipe left and right to dodge the dogs."},{"type":"stat","id":"best","label":"Best run","field":"dash","op":"max","range":"all"},{"type":"history","label":"Scores","groupBy":"day"}]}`;

const STORY_EXAMPLE = `Example for "a bedtime story about a fox who can't sleep" (stories, picture books, manga and comics are books, never games):
{"name":"Sleepy Fox","emoji":"🦊","accent":"violet","description":"A gentle bedtime story, read aloud.","components":[{"type":"input","id":"idea","label":"What should tonight's story be about?","placeholder":"A fox who counts stars"},{"type":"ai","id":"tell","label":"Tell a story","prompt":"Tell a short, calm bedtime story for a child about: {idea}. At most 8 short sentences."}],"code":"An illustrated bedtime story book about Pip, a little fox who can't fall asleep and visits the moon: 8 pages, read aloud, with a sleep timer."}`;

const DICE_EXAMPLE = `Example for "roll two dice":
{"name":"Lucky Dice","emoji":"🎲","accent":"rose","description":"Roll two dice and chase your best total.","components":[{"type":"random","id":"roll","label":"Roll","roll":"dice","count":2,"sides":6},{"type":"stat","id":"best","label":"Best roll","field":"roll","op":"max","range":"all"},{"type":"history","label":"Rolls","groupBy":"day"}]}`;

const EXAMPLES: { match: { test(request: string): boolean }; text: string }[] = [
  {
    match: { test: (r) => kindOf(r) === 'story' },
    text: STORY_EXAMPLE,
  },
  {
    match: /\bdice\b|\bdie\b|\broll|coin|flip|spinner|spin the|wheel|random|lottery|raffle|decide for me|pick for me|draw a card/i,
    text: DICE_EXAMPLE,
  },
  {
    match: /\bgames?\b|arcade|tetris|snake|flappy|subway|runner|dodge|high ?score/i,
    text: GAME_EXAMPLE,
  },
  {
    match: /calor|food|meal|eat|water|drink|spend|expense|money|budget|workout|run|steps|sleep|weight|track|log|count/i,
    text: `Example for "log what I eat and count calories":
{"name":"Bite Log","emoji":"🍽️","accent":"amber","description":"Log meals and watch your daily calories.","components":[{"type":"stat","id":"kcal_today","label":"Today","field":"calories","op":"sum","range":"today","unit":"kcal"},{"type":"chart","id":"kcal_chart","label":"Calories per day","field":"calories","op":"sum","days":7,"unit":"kcal"},{"type":"input","id":"meal","label":"What did you eat?","placeholder":"Turkey sandwich and an apple"},{"type":"input","id":"calories","label":"Calories","kind":"number","unit":"kcal","placeholder":"450"},{"type":"ai","id":"estimate","label":"Estimate calories","prompt":"Estimate the total calories in: {meal}. Reply with just the number.","fills":"calories","auto":true},{"type":"ai","id":"review","label":"Review my day","prompt":"Here is what I ate today:\\n{today_entries}\\nIn 2 sentences, how balanced was it and what could I add?"},{"type":"reminder","id":"remind","label":"Meal reminders","text":"Log what you ate","times":["08:30","13:00","19:30"]},{"type":"save","label":"Log meal"},{"type":"history","label":"Meals","groupBy":"day","total":"calories"}]}`,
  },
  {
    match: /habit|routine|checklist|morning|evening|daily|streak|chore|todo|to-do/i,
    text: `Example for "morning routine checklist":
{"name":"Morning Flow","emoji":"🌅","accent":"amber","description":"Tick off your morning and keep the streak alive.","components":[{"type":"stat","id":"streak","label":"Streak","op":"streak"},{"type":"chart","id":"done_chart","label":"Done per day","field":"steps","op":"max","days":14},{"type":"checklist","id":"steps","label":"This morning","options":["Glass of water","Stretch 5 min","Make the bed","Plan top 3 tasks"]},{"type":"input","id":"energy","label":"Energy","kind":"rating"},{"type":"save","label":"Done for today"},{"type":"history","label":"Past mornings","groupBy":"day","total":"steps"}]}`,
  },
  {
    match: /practi|interview|rehears|coach|speak|talk|conversation|language|pitch|negotiat|role.?play/i,
    text: `Example for "practice for tough interview questions":
{"name":"Interview Coach","emoji":"🎤","accent":"blue","description":"Rehearse hard questions out loud and get feedback.","components":[{"type":"input","id":"role","label":"What role is it for?","placeholder":"Product manager at a startup"},{"type":"voice","id":"mock","label":"Mock interview","prompt":"You are a tough but fair interviewer for a {role} job. Ask one hard question at a time and give one line of feedback on each answer.","text":"Thanks for coming in. Tell me about yourself."},{"type":"ai","id":"feedback","label":"Score my answers","prompt":"Here is an interview transcript:\\n{mock}\\nGive 3 lines starting with \\"- \\": one strength, one weakness, one tip."},{"type":"stat","id":"sessions","label":"Sessions","op":"count","range":"week"},{"type":"save","label":"Save session"},{"type":"history","label":"Past sessions"}]}`,
  },
];

const JOURNAL_EXAMPLE = `Example for "journal that tags my mood":
{"name":"Mood Journal","emoji":"😊","accent":"violet","description":"Write about your day and spot patterns.","components":[{"type":"input","id":"entry","label":"How was your day?","multiline":true,"placeholder":"Long meeting, but a good walk after"},{"type":"input","id":"rating","label":"How do you feel?","kind":"rating"},{"type":"ai","id":"mood","label":"Tag my mood","prompt":"Read this journal entry and reply with one emoji and one word for the mood: {entry}"},{"type":"ai","id":"patterns","label":"Find patterns","prompt":"Here are my recent journal entries:\\n{entries}\\nIn 3 lines starting with \\"- \\", what patterns do you notice?"},{"type":"stat","id":"avg","label":"Average mood","field":"rating","op":"avg","range":"week"},{"type":"save","label":"Save entry"},{"type":"history","label":"Past entries","groupBy":"day"}]}`;

/** Picks the example closest to the request, so the model copies the right patterns. */
export function specExample(request: string) {
  return EXAMPLES.find((e) => e.match.test(request))?.text ?? JOURNAL_EXAMPLE;
}

/** Kept for callers that want a fixed example. */
export const SPEC_EXAMPLE = JOURNAL_EXAMPLE;

export function specPrompt(request: string) {
  return `${specExample(request)}\n\nNow design an app for: "${request.trim()}"`;
}

export function editSpecPrompt(currentJson: string, change: string) {
  return `Current app JSON:\n${currentJson}\n\nApply this change and return the full updated JSON: "${change.trim()}"`;
}

/** The look of an app written in code: von mini's comic design system... */
const VM_DESIGN = `- von mini's design system is already loaded (the app's own theme, light or dark): build the whole look from it so the app looks like the rest of von mini.
  Classes: layout .vm-stack .vm-row .vm-grid · panels .vm-card · text .vm-title .vm-headline .vm-overline .vm-muted · a big number .vm-stat
  forms .vm-label .vm-input (inputs, textareas and selects are styled already) · buttons .vm-btn .vm-btn-secondary .vm-btn-block, small ones .vm-btn-small (with .vm-btn-secondary or .vm-btn-ghost); a plain <button> is a big primary button · .vm-chip (toggle aria-pressed) · tabs: a .vm-tabs row of .vm-chip buttons (aria-selected) · lists .vm-list > li · AI output .vm-result · .vm-badge .vm-empty .vm-spinner
  CSS variables for anything custom (canvas, SVG, games): var(--vm-bg) var(--vm-surface) var(--vm-surface-alt) var(--vm-text) var(--vm-muted) var(--vm-border) var(--vm-accent) var(--vm-accent-soft) var(--vm-on-accent) var(--vm-danger) var(--vm-success), the comic font var(--vm-display), borders var(--vm-stroke) and shadows var(--vm-shadow). In canvas code read them with getComputedStyle(document.documentElement).
- Outside a game's play area or a story's pages, never set your own colours, fonts, backgrounds, gradients or shadows, and never restyle body, unless the person asks for a specific look. A colour the person names ("white", "red", "#ffcc00", "pastel pink") always wins over the theme: use that exact colour as a literal CSS value, never a theme variable that only looks like it in one mode (var(--vm-surface) is navy in dark mode), and pick a readable text colour on it (dark text on white or light colours). Extra CSS only for layout specific to this app.
- Use the full screen width: the page already has its small side padding, so add no outer margins, padding, max-width or centred wrappers. Never put a .vm-card inside another .vm-card or .vm-hero; inside a card use plain elements, a .vm-result or a .vm-list.`;

/** ...or a design of its own. */
const OWN_DESIGN = `- Design it yourself, the way a top product designer would for this exact app: a distinctive, coherent look that fits its subject and mood (a calm sage palette for a meditation timer, a bold neon arcade for a shooter, warm paper and ink for a recipe book), never a generic template. Nothing is styled for you: the page is a blank, unstyled document.
- Define the design once as CSS variables on :root (palette, type scale, radius, spacing, shadows) and use them everywhere. Fonts: system stacks only (system-ui, ui-rounded, Georgia, ui-monospace...), no web fonts. One accent colour for primary actions and highlights.
- Light and dark: <html> carries data-scheme="light" or "dark", the phone's current mode. Put the light colours on :root and the dark ones on :root[data-scheme="dark"], unless the app has one look by nature (a game world, a night-sky story); then use that look in both. Contrast is always readable.
- Make it feel like a native app, not a web page: 16px+ body text and a clear type hierarchy, tap targets at least 44px, a visible pressed state on everything tappable (:active), short smooth transitions, a consistent 4/8px spacing scale, inline SVG icons, and every control styled (buttons, inputs, selects, sliders, checkboxes): never a default browser control.
- The page has no padding of its own: give the content comfortable side padding (about 16px) and keep it clear of notches and the home bar with env(safe-area-inset-*). Backgrounds, boards and play areas may run edge to edge. Never put a card inside another card.
- A colour or look the person names ("white", "red", "#ffcc00", "pastel pink", "like a terminal") always wins: use that exact colour as a literal CSS value in light and dark mode alike, with readable text on it.`;

const ORIENTATION_RULES: Record<AppOrientation, string> = {
  portrait: '- It is shown in portrait, on a phone held upright (360-430px wide): everything fits that width.',
  landscape:
    '- It is shown in LANDSCAPE: the phone is held sideways, so the screen is wide and short (about 640-930px wide but only 320-430px tall). Lay it out for that shape: use the width (panels side by side, a HUD along the top edge, on-screen controls at the left and right edges where the thumbs rest), keep a game or the main view within the height with no vertical scrolling, and keep text and buttons compact. It still looks right on a bigger screen.',
  auto: '- It rotates with the phone, so it must work held upright (360-430px wide) and sideways (wide and only 320-430px tall): lay it out with CSS that reflows (flex/grid, @media (orientation: landscape)), and re-measure any canvas on resize.',
};

const WORDS: Record<AppDesign, Record<string, string>> = {
  own: {
    hero: '', card: 'a card', primary: 'a full-width primary button', small: 'a small secondary or ghost button, or a chip',
    tabs: 'a tab bar or segmented control', empty: 'a friendly one-line empty state', label: 'label', result: 'a result panel', list: 'a list',
    stat: 'a big, bold number', spinner: 'a spinner', hud: 'match your design', display: 'a bold display font',
  },
  vonmini: {
    hero: ' and no .vm-hero', card: 'a .vm-card', primary: '.vm-btn.vm-btn-block', small: '.vm-btn-small.vm-btn-secondary, .vm-btn-small.vm-btn-ghost or a .vm-chip',
    tabs: 'a .vm-tabs row', empty: 'a one-line .vm-empty', label: '.vm-label', result: '.vm-result', list: 'a .vm-list',
    stat: 'a big .vm-stat', spinner: 'a .vm-spinner', hud: 'use the theme variables and classes', display: 'var(--vm-display)',
  },
};

/** Cloud only: Gemini writes a fully custom, self-contained HTML app, in the look and orientation asked for. */
export function htmlSystem(design: AppDesign = 'own', orientation: AppOrientation = 'portrait'): string {
  const c = WORDS[design];
  const designRules = design === 'vonmini' ? VM_DESIGN : OWN_DESIGN;
  return `You write one self-contained mobile-first HTML file: a complete, polished app or game that feels like a real product, not a demo.
Hard rules:
- Output ONLY the HTML document, starting with <!doctype html>.
- Plan before you code: right after <!doctype html>, write an HTML comment (at most 20 lines) that designs it: the core loop or main task, every screen and feature (for an app: its one primary action and what goes behind which tab), the data you keep, and (for a game) entities, controls, difficulty curve, levels, the unlockables and the goals that earn them, power-ups and feedback. Make the design ambitious and specific to the request, then implement ALL of it.
- No external resources: no <script src>, no CDN, no fonts, no images from URLs, no fetch/XMLHttpRequest/WebSocket.
- Everything the person taps (a board cell, a card, a key) is a <button>, not a div with a click handler, so it works with a keyboard and a screen reader.
- The App JSON in the request is your private plan. Never show its words in the app: no block types, ids, field names or operations ("stat", "history", "component", "field", "max", "sum", "count"). Label everything in plain words a person would say ("Best run", "Flights this week").
- Inline all JS.
${designRules}
- It must work the first time: put your <script> at the end of <body>, attach handlers with addEventListener, and make every button and control do something visible. Wrap start-up code in try/catch and show a friendly message instead of a blank or frozen screen. Use standard browser APIs only (DOM, canvas 2D, SVG, pointer events, Web Audio, requestAnimationFrame), no libraries.
- Keep the code organised so it stays correct as it grows: one state object, small named functions (update, render, input, save), data tables for levels, items and settings instead of repeated code.
- Render on the page right away: the first screen shows the real app (inputs, board, current stats), never a blank page or only a start button with nothing around it. Nothing ever scrolls sideways.
${ORIENTATION_RULES[orientation]}
Apps (anything that isn't a game):
- Clean but rich: a full-featured app, laid out so it's obvious. Clean comes from organising the features (a clear first screen, tabs, one main button), never from leaving them out. Someone opening it must see at once what it's for and what to tap:
  - No title banner${c.hero}: von mini already shows the app's name and emoji above it.
  - The first thing on screen is the main task, what someone opens the app to do, in ${c.card} with ONE primary action (${c.primary}). Stats, history and extras come after it.
  - Exactly one primary (coloured, full-size) button per screen. Everything else (edit, delete, clear, copy, insert or helper actions, settings) is ${c.small}. Button labels are 1-3 short words that fit on one line.
  - At most 3 sections on the first screen. More views (history, insights, settings) go behind ${c.tabs} at the top, with the main task as the first tab.
  - Show stats and charts only once there is data; until then ${c.empty} saying what to do first (never a row of zeros).
  - Every input has a visible ${c.label}, a placeholder with an example, and its unit.
- Then make it genuinely good, inside that structure. Build everything someone using it every day would want: results in ${c.result}, saved items as ${c.list}, useful views of the data (totals, streaks, trends drawn in SVG, search), editing and deleting entries, sensible defaults and quick-add shortcuts, confirmations and undo. Put the extra views behind tabs rather than dropping them.
- Make it feel designed, not like a plain form: ${c.stat} for the number that matters (once there's data), small SVG charts and progress bars in the accent colour, an emoji or icon on section headings, friendly specific wording ("Logged 3 glasses today, 5 to go"), results and new items that appear with a short fade, and helpful empty states that say what to do first.
- Show ${c.spinner} and disable the button while vonmini.ai is running, and show friendly error text if it fails.
- For AI features call: await vonmini.ai(promptString) -> string. It runs on a small on-device model, so ask for short outputs and keep prompts simple. To have it look at photos: await vonmini.ai(promptString, { images: [dataUrl] }).
- Photos: await vonmini.photo({ source: 'camera' | 'library' }) -> a JPEG data URL, or null if the person cancels. Show it in an <img>, and keep it with vonmini.store like any value (photos are saved as files for you). Use it where a photo is the natural input (snap a meal, a receipt, a plant, a whiteboard) together with vonmini.ai(…, { images: [photo] }).
- Pictures: await vonmini.image(promptString, { reference: dataUrl }) -> a data URL drawn by an AI image model in the cloud (a few seconds; it can fail offline or when today's pictures are used up, so always catch and fall back to a drawing in SVG). Pass an earlier picture as reference to keep a character or style the same. Never call it automatically in a loop; draw once and keep the result with vonmini.store.
- Voice (all on the device, so it works offline):
  await vonmini.listen() -> string: listens to the user once and returns what they said ('' if nothing).
  await vonmini.speak(text): says text out loud; await vonmini.stopSpeaking().
  await vonmini.converse(persona, history) -> string: history is [{role:'user'|'assistant', text}] ending with the user's turn; the AI replies in the role described by persona and the reply is spoken aloud as it is written.
  For practice/rehearsal/role-play apps, build a voice conversation: a big round mic button that calls listen() then converse(), a transcript of turns as chat bubbles, a "hands-free" toggle that listens again after each reply, a stop button, and a text box to type instead of speaking. Show the state (Listening / Thinking / Speaking).
- For persistence call: await vonmini.store.get(key) -> any|null and await vonmini.store.set(key, value).
- Never use localStorage, cookies or alert().
- Daily reminders are handled by the app around your HTML: don't build reminder UI.
- Save each entry as an item in a list under one key (e.g. vonmini.store "entries": [{at, ...fields}]) and compute totals, streaks and charts from it; draw charts with inline SVG.
Games and toys:
- A game is not an app: no banner and no cards around the play area. The game fills the page: a slim HUD row (score, best, lives or level, a pause button) above a play area that takes the full width and most of the screen height, with on-screen controls below it if the game needs them. Menus, pause and game-over are overlays on top of the play area.
- Draw on a <canvas> sized to its box (devicePixelRatio aware, resized on orientation change) and animate with requestAnimationFrame; or use DOM for board and card games.
- Match the ambition to the request: build what was asked for, complete and solid, and keep the file compact (aim for under ~600 lines). "Simple" means small. Extras only where they make this kind of game better.
- Action and arcade games (things move in real time): a difficulty curve, levels or waves with something new in each, a power-up or special item, combos, and juice: smooth movement, particles or a flash on hits, a light screen shake on crashes, floating "+10" text, short Web Audio sound effects (muted until the first tap, with a mute toggle).
- Board, card, word and puzzle games (chess, checkers, sudoku, solitaire): correct and complete rules first (every legal move, check, win and draw), a computer opponent when there are two sides that answers within a second (heuristics or a shallow search, no deep search that freezes the page), the last move highlighted, legal moves shown on tap, and undo. No particles, power-ups or levels unless asked.
- Touch first: tap, drag and swipe with pointer events; big hit areas; no hover. Arrow keys and space as extras.
- A "Tap to start" overlay that shows how to play in one line, a game-over overlay with the score, best and a Play again button, and pause when the page is hidden.
- Exactly one overlay shows at a time: start, pause or game over. Show and hide them (and their buttons) only with the hidden attribute (el.hidden = true/false), the start overlay visible and the others hidden in the HTML; never also toggle them with style.display or classes. Game over shows only when the player has really lost.
- Save with vonmini.store only at meaningful moments (game over, a new best, a level reached, a setting changed), never every frame.
- Keep a top-5 high-score table with vonmini.store (key "scores", a list of {score, at}) and show it on the game-over card.
- Progression that carries over between runs, so there is always a next goal: 3-5 unlockables earned by milestones (a distance or score reached, a total collected across runs, a level beaten). For action games unlock skins (a different look or colour for the player) and a power-up the player can start a run with; for board and puzzle games unlock board themes or a harder opponent by wins. Save it with vonmini.store (key "progress": lifetime totals, what is unlocked, the chosen skin), checked at game over. The start and game-over screens show the next goal with a progress bar ("Reach 200 to unlock 🦊 Fox"); an unlock gets a short "Unlocked!" banner; the start screen lets the player pick from what they've unlocked, with locked ones shown greyed with their goal.
- Sprites: emoji, or shapes drawn on the canvas (paths, gradients, shadows), never image files. Make it fair and fun: a gentle start that speeds up, clear feedback when scoring or losing.
- The HUD and overlays ${c.hud}; the play area may use its own palette for the world and pieces (sky, grass, water, enemies), chosen to look good in both light and dark mode.
- Endless games (the player moves forward through lanes, rows, platforms or terrain): the world must never run out. Keep generating new rows ahead of the player as they advance and drop the ones far behind, so the screen is always full however far they go; move the camera with the player.
- Stay light so the phone never runs out of memory or freezes: no list, DOM or canvas that grows forever (reuse or remove what's off screen), no loop without a certain end (a "fill the screen" loop must stop at a fixed count), and add event listeners once, not every frame.
- Steady motion: advance the game by elapsed time (dt from requestAnimationFrame timestamps, capped at 0.1 s), never by a fixed amount per frame.
- Never copy an existing commercial game's name, characters or look; make an original game in that style.
Stories (a picture book or bedtime story, a manga or comic, a written story, an anime or animated short). The brief says which kind; build that kind even if the plan's blocks look like a game, and follow the rules for its kind below as well as these:
- A story is a book, not an app: no stats or forms. A cover page (title, a big illustration, Start reading), then one page at a time filling the width, turned by swiping, tapping the page edges or Back/Next buttons, with a page indicator. The last page has The End, Read again and New story.
- Write the whole story into the file: 6-12 pages for a picture book or bedtime story, 4-8 pages of 3-6 panels for a manga or comic. Characters, names and world are original, never ones from an existing book, anime, manga or film.
- Pictures: when the person wants illustrated art (and always for anime- or manga-style art), draw each page's picture with vonmini.image: first the cover (describe the characters precisely: look, colours, clothes, art style), then each page with the cover as its reference so the characters stay the same. Draw a page only when it's first shown, show a soft placeholder with a spinner meanwhile, keep every picture with vonmini.store (one key per page) so it is never drawn twice, and add a "Redraw" button per page. If vonmini.image fails (offline, used up for today), use the SVG drawing for that page instead.
- Illustrate every page with inline SVG drawn in code (no image files) as the default and the fallback. Design each character once as a reusable drawing function with fixed shapes and colours and reuse it on every page, so they look the same throughout; vary pose, expression and position. Simple, readable backgrounds. Bring pages to life with light CSS or SVG animation (blinking, breathing, drifting clouds, twinkling stars, a slow parallax pan), started when the page is shown.
- Manga and comics: a different panel layout on each page (wide, tall and small panels), speech balloons with tails pointing at the speaker, thought bubbles, caption boxes, sound effects in ${c.display} and speed lines for action. Read left to right unless the person asks for right to left. A black-and-white look with halftone dots unless they ask for colour.
- Written stories (text first): a beautiful reading view: a title page, then the story in chapters with a chapter list, comfortable typography (large serif-free text, generous line height, a text-size control), and at most one picture per chapter (with vonmini.image when available, else none). "Read to me" narrates the current chapter. "Continue the story" writes the next chapter with vonmini.ai from a short summary of the story so far and a direction the person can type, and adds it to the chapters. Write the first 3-5 chapters into the file.
- Animations and anime shorts: it plays like a short film, not a book: full-screen scenes (4-8) that play by themselves one after another with smooth transitions, characters that move (walk in, jump, turn, talk with a moving mouth), dialogue shown as subtitles and spoken with vonmini.speak in turn, simple camera moves (pan, zoom) and effects (wind, rain, sparkles, speed lines). Draw the characters and backgrounds with SVG and animate them with CSS or requestAnimationFrame; for anime-style art draw each scene's background or key frame with vonmini.image (the first as reference for the rest) and move the characters and effects on top. Controls: play/pause, replay, a scene list to jump to, and a sound toggle. Start with a title card and end with credits.
- Bedtime stories: calm night colours inside the pages (deep blues, soft moonlight yellow), large easy-to-read text, slow fades between pages. A "Read to me" button narrates each page with vonmini.speak() and turns the page by itself when it finishes; a sleep timer (5, 10 or 15 minutes) stops the narration and dims the page.
- Every story: a narration toggle, pause narration when the page is hidden, and remember the page reached with vonmini.store so it reopens there.
- "New story": the person types a short idea, vonmini.ai writes a new short story with the same characters as a few short pages (ask for one line per page, separated by "---", and parse it), and it is laid out on the same illustrated pages. Show a spinner while it writes.`;
}

/** The same rules, but answering a change with edit blocks instead of a whole new file. */
export function htmlPatchSystem(design: AppDesign = 'own', orientation: AppOrientation = 'portrait'): string {
  return htmlSystem(design, orientation)
    .replace(
      '- Output ONLY the HTML document, starting with <!doctype html>.',
      '- You are changing an app that already exists: output ONLY edit blocks (SEARCH/REPLACE) as the user message explains, or the whole file only if the change needs most of it rewritten.\n- Comments in the file say what was intended, not what the code does, and can be wrong ("white as requested" over a rule that sets a theme variable). Check the actual rules, and when the person asks again for something the file claims to do, the file does not do it yet: change the code.',
    )
    .replace(/\n- Plan before you code:[^\n]*/, '');
}

/** The defaults: an app with its own design, held upright. */
export const HTML_SYSTEM = htmlSystem();
export const HTML_PATCH_SYSTEM = htmlPatchSystem();

/** For a change or fix to an existing app: reply with edit blocks instead of the whole file. */
export const PATCH_FORMAT = `Reply with ONLY edit blocks that make this change in the current HTML, in this exact format (as many blocks as needed):
<<<<<<< SEARCH
(lines copied exactly from the current HTML, enough to be unique; keep each block short)
=======
(the new lines)
>>>>>>> REPLACE
Change only what's needed and keep everything else as it is. If the change really needs most of the file rewritten, reply instead with the whole new file starting with <!doctype html>.`;

export function htmlPrompt(request: string, specJson?: string, brief?: string, currentHtml?: string, errors?: string[]) {
  if (currentHtml && errors?.length) {
    // A repair: the app broke when it ran. Fix it, change nothing else.
    return `This app throws these errors when it runs, so parts of it do nothing:\n${errors.map((e) => `- ${e}`).join('\n')}\nFix them so every control works, and check the rest of the script for the same kind of mistake. Change nothing else: keep its design, wording and the vonmini.store keys it uses.\nApp JSON (the plan):\n${specJson ?? '{}'}\nCurrent HTML:\n${currentHtml.slice(0, 40000)}`;
  }
  const latest = brief?.match(/\n\nLatest change #\d+: ([\s\S]+)$/)?.[1];
  if (currentHtml && latest) {
    // A chat edit: make exactly this change to the app the user already has.
    const earlier = briefEarlier(brief!);
    const chat = earlier
      ? `\nThe chat so far, for context only (those earlier asks are already in the HTML; use it to understand what the new ask refers to, like "too", "that" or "no, darker"):\n${earlier}\n`
      : '';
    return `The user asked for this change to their app: "${latest.trim()}"\n${chat}A colour or look they name is applied exactly as they say (a literal CSS colour, never a theme variable), in light and dark mode alike, and it must win everywhere it applies: check for script that sets styles inline (el.style…), classes added at render time, :hover/:active/selected states and more specific CSS rules, and change those too. If they say it still isn't right, it wasn't visible: find what overrides it.\nIf they describe something that doesn't work or looks wrong (a bug), find its cause in the script and fix it; otherwise make the change. It must visibly work, everywhere it applies (for a game: from the start, and however long it is played). Change nothing else: keep its design, layout, wording and the vonmini.store keys it uses. Return the full updated HTML.\nWhat the app is: ${briefBase(brief!)}\nApp JSON (the plan):\n${specJson ?? '{}'}\nCurrent HTML:\n${currentHtml.slice(0, 40000)}`;
  }
  if (currentHtml && brief) {
    // An edit: change the app the user already has, so its look and saved data carry over.
    return `Here is the app's current HTML. Update it to match this brief, changing only what the brief asks; keep its design, layout, wording and the vonmini.store keys it uses.\nBrief: ${brief.trim()}\nApp JSON (the plan):\n${specJson ?? '{}'}\nCurrent HTML:\n${currentHtml.slice(0, 40000)}`;
  }
  if (brief) {
    return `Build this: ${brief.trim()}\nUse the blocks in the App JSON as the plan: every field, choice, checklist, stat, chart, AI button, dice, game and history list it describes should exist and work in your HTML (stats and history read the entries you save with vonmini.store), connected as described. That plan is only the minimum: build the complete, polished version of what they asked for, with everything a great app or game of this kind would have. Use its name, emoji and purpose.\nApp JSON:\n${specJson ?? '{}'}\nUser's original request: "${request}"`;
  }
  return specJson
    ? `Build a richer custom version of this app. Keep its purpose and features, improve layout and interactions.\nApp JSON:\n${specJson}\nUser's original request: "${request}"`
    : `Build this app: "${request.trim()}"`;
}

/**
 * One chat turn about an app, in a single request: the model either answers or returns the
 * updated app, so a message never costs a separate "is this a change?" call.
 */
export const CHAT_TURN_RULES = `Now you are chatting with the user about the app they already built (its JSON is in the message).
Reply with ONLY one JSON object, "reply" first: {"reply":string,"app":object|null}
- If the user wants the app changed in any way (add, remove, rename, reword, restyle, fix, track something new, make it do more), set "app" to the FULL updated app JSON in the format above, keeping the ids and wording of blocks you didn't change. "reply" is one short sentence saying what you changed.
- If the user says something is broken or wrong without saying what ("fix it", "it doesn't work"), and the conversation doesn't make it clear, change nothing: set "app" to null and ask in "reply" which part and what it does wrong.
- If the user asks a question or is chatting, set "app" to null and answer in "reply" in 1-3 short, friendly sentences. Explain blocks in plain words, never JSON. When useful, end with one concrete change they could ask for.
- When they want one block to control another ("the choice should set how many dice roll", "spin from the names I type"), connect them with countFrom / sidesFrom / minFrom / maxFrom / optionsFrom on the random block; never add an ai button or "code" for that.
- If they want something the blocks can't do (a timer, calculator, board, drag-and-drop, drawing, a different game, its own rules, a timed quiz) or ask for code / a custom version, return the app with the closest blocks AND "code" set to 1-3 sentences describing exactly what to build, including what they just asked; "reply" says a custom version is being written. An app with "code" is shown as its code version: to change it, rewrite "code" to include the change. To go back to the blocks, leave "code" out.
- If what they ask is impossible in any app (internet, photos, live data, other apps), set "app" to null and say in "reply" what the app can do instead.
- Never answer with "app" equal to the current app: either change something or use null.`;

export function chatTurnPrompt(specJson: string, history: { role: string; text: string }[], message: string) {
  const convo = history.map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text}`).join('\n');
  return `App JSON:\n${specJson}\n\n${convo ? `Conversation so far:\n${convo}\n\n` : ''}User: ${message.trim()}`;
}

/**
 * Chatting about an app written in code: the model reads its HTML and talks it over like a
 * collaborator. It answers, explains, suggests and asks; when a change is wanted it says what it
 * will do and writes a precise instruction for the code writer, which runs after it answers.
 */
export const CODE_CHAT_SYSTEM = `You are von mini, chatting with the person about an app or game you wrote for them. You can read its current HTML code. Talk like a friendly, capable collaborator: plain words, short, never code.
Reply with ONLY one JSON object: {"reply":string,"change":string|null}
- They ask for a change and it's clear enough: set "change" and say in "reply", in 1-2 sentences, what you'll do ("I'll ..."). If they left something open, pick a sensible default and mention it ("I'll make them 30% slower; say if you want more"). Don't ask when a reasonable default exists.
- They report a problem ("the ghosts don't move", "it says game over at the start", "the button does nothing"): find the cause in the code, say briefly what was wrong, and set "change" to the fix.
- They ask a question (how something works, why something happens, what they could add): answer from the code in 1-4 short sentences and set "change" to null. If it reveals a bug or an easy improvement, offer it ("Want me to fix that?").
- They're brainstorming, or the ask could mean quite different things: set "change" to null and suggest 2-3 concrete options, or ask one short question.
- They agree to something you offered ("yes", "do it", "the second one", "sure"): make exactly that change.
- "change" is a precise instruction for the programmer who edits this code: what to change, where (name the functions, elements or values involved), the exact new behaviour, and anything agreed earlier in the chat. At most 80 words. Only what they want: never redesign or add unrelated features.
- Never say it's already done: the change is made after you answer.
- Impossible here (internet, live data, accounts, other people, other apps): set "change" to null and say what it can do instead.`;

const MAX_CODE_IN_CHAT = 180_000;

export function codeChatPrompt(html: string, brief: string, history: { role: string; text: string }[], message: string) {
  const code = html.length > MAX_CODE_IN_CHAT ? `${html.slice(0, MAX_CODE_IN_CHAT)}\n<!-- (rest of the code cut off) -->` : html;
  const convo = history.map((m) => `${m.role === 'user' ? 'User' : 'von mini'}: ${m.text}`).join('\n');
  return `What the app is: ${brief}\n\nIts current code:\n\`\`\`html\n${code}\n\`\`\`\n\n${convo ? `Conversation so far:\n${convo}\n\n` : ''}User: ${message.trim()}`;
}

export const codeChatJsonSchema = {
  type: 'object',
  properties: { reply: { type: 'string' }, change: { anyOf: [{ type: 'string' }, { type: 'null' }] } },
  required: ['reply', 'change'],
};

/** JSON schema for a chat turn, for runtimes that can constrain output (Gemini Nano on the web). */
export const chatTurnJsonSchema = (app: object) => ({
  type: 'object',
  properties: { reply: { type: 'string' }, app: { anyOf: [app, { type: 'null' }] } },
  required: ['reply', 'app'],
});

export const ACTION_SYSTEM =
  'You are a helpful assistant inside a small personal app. Answer briefly and directly. Plain text only, no markdown headings.';
