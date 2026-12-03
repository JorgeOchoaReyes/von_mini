/**
 * Which of your own apps show in the Arcade tab. A game you build goes there by itself; any app
 * can be added or taken off from its ⋯ menu (`SavedApp.arcade`).
 */
import type { SavedApp } from '../storage/store';
import { kindOf } from '../ai/kind';
import { isStarter } from './deleteApp';

const GAME_WORDS =
  /\b(games?|chess|checkers|draughts|sudoku|solitaire|arcade|puzzle|tic[- ]?tac[- ]?toe|platformer|shooter|racing|racer|pinball|pong|minesweeper|crossword|trivia|memory match|match[- ]3|endless runner|dodge|maze)\b/i;

/** Whether an app looks like a game: it has a game block, or it's described as one. */
export const looksLikeGame = (app: SavedApp) =>
  app.spec.components.some((c) => c.type === 'game') || (GAME_WORDS.test(`${app.request} ${app.spec.name} ${app.spec.description ?? ''}`) && kindOf(app.request) !== 'story');

/** Whether one of your apps shows in the Arcade: your choice, else whether it's a game. */
export const inArcade = (app: SavedApp) => !isStarter(app) && (app.arcade ?? looksLikeGame(app));
