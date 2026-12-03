// What a request is: a game, a story (and which kind) or an app.
import test from 'node:test';
import assert from 'node:assert/strict';
import { kindOf, storyStyle, storyBrief } from '../src/ai/kind.ts';

test('games, stories and apps are told apart', () => {
  assert.equal(kindOf('A space shooter game where a cat fights fish'), 'game');
  assert.equal(kindOf('A manga game about a ninja'), 'game');
  assert.equal(kindOf('a chess game'), 'game');
  assert.equal(kindOf('A short manga about a shy ninja girl on her first mission, with speech bubbles and action panels'), 'story');
  assert.equal(kindOf("A bedtime story about a little fox who can't fall asleep"), 'story');
  assert.equal(kindOf('an anime about a robot who wants to be a chef'), 'story');
  assert.equal(kindOf('write me a mystery novel in chapters'), 'story');
  assert.equal(kindOf('A habit tracker that reflects on my week'), 'app');
  assert.equal(kindOf('Rewrite my messages in a different tone'), 'app');
});

test('stories get the right style', () => {
  assert.equal(storyStyle('A short manga about a shy ninja girl'), 'manga');
  assert.equal(storyStyle('a comic strip about my cat'), 'manga');
  assert.equal(storyStyle('an anime about a robot chef'), 'animation');
  assert.equal(storyStyle('an animated short about a lost balloon'), 'animation');
  assert.equal(storyStyle('write me a mystery story in chapters'), 'written');
  assert.equal(storyStyle('a short story about a lighthouse keeper'), 'written');
  assert.equal(storyStyle("a bedtime story about a fox who can't sleep"), 'picture-book');
  assert.equal(storyStyle('a story about a dragon for my daughter'), 'picture-book');
  assert.match(storyBrief('an anime about a robot chef'), /animated short story .* not a game/);
});
