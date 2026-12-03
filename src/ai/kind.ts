/**
 * What someone asked for: a game, a story or an app, and for a story, which kind. Decided from
 * the request's words, so the plan and the code writer build the right thing (a story never
 * becomes a game, a game is never laid out like a form). Pure and fast: no model call.
 */
export type Kind = 'game' | 'story' | 'app';
export type StoryStyle = 'picture-book' | 'manga' | 'written' | 'animation';

const MANGA = /\b(manga|manhwa|comics?|comic strips?|comic books?|graphic novels?|webtoons?|panels?|speech (bubbles|balloons))\b/i;
const ANIMATION = /\b(anime|animation|animated (story|short|film|movie|series|scene|cartoon|tale)|cartoon|short film|mini.?movie|film|movie|music video)\b/i;
const WRITTEN = /\b(write|written|text( only)?|chapters?|novels?|novellas?|short story|fan.?fic(tion)?|poems?|poetry|essay|no (pictures|images|art)|without (pictures|images|art)|just (text|words))\b/i;
const PICTURE_BOOK = /\b(bedtime|picture ?books?|storybooks?|illustrated|for (kids|children|my (son|daughter|kid))|fairy ?tales?|fables?)\b/i;
const STORY = /\b(stor(y|ies)|tales?|fables?|bedtime|storybooks?|picture ?books?|novels?|novellas?|fan.?fic(tion)?|poems?|chapters?)\b/i;
const GAME = /\b(games?|playable|arcade|high ?scores?|levels?|quiz(zes)?|puzzles?|chess|checkers|sudoku|trivia|platformer|shooter|racing|runner|snake|tetris|tic.?tac.?toe|interactive fiction|choose your own adventure)\b/i;

/** Game, story or app, from the request's words. "A story game" is a game. */
export function kindOf(request: string): Kind {
  if (GAME.test(request)) return 'game';
  if (STORY.test(request) || MANGA.test(request) || ANIMATION.test(request)) return 'story';
  return 'app';
}

/** For a story: picture book (the default), manga/comic, written (text first) or animation. */
export function storyStyle(request: string): StoryStyle {
  if (MANGA.test(request)) return 'manga';
  if (ANIMATION.test(request)) return 'animation';
  if (WRITTEN.test(request) && !PICTURE_BOOK.test(request)) return 'written';
  return 'picture-book';
}

const BRIEF: Record<StoryStyle, string> = {
  'picture-book': 'An illustrated story book (pages with pictures, read aloud), not a game',
  manga: 'A manga or comic book (panels and speech balloons), not a game',
  written: 'A written story (text in chapters, made for reading), not a game',
  animation: 'An animated short story that plays like a film (moving scenes, dialogue and narration), not a game',
};

/** The code brief for a story request. */
export const storyBrief = (request: string) => `${BRIEF[storyStyle(request)]}: "${request.slice(0, 400)}"`;
