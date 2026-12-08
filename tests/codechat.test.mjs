// The Edit chat for apps written in code: it reads the code and talks, and changes only when asked.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { parseCodeChat } from '../src/ai/chatTurn.ts';
import { CODE_CHAT_SYSTEM, codeChatPrompt } from '../src/ai/prompts.ts';

test('an answer has no change; a change carries its instruction', () => {
  assert.deepEqual(parseCodeChat('{"reply":"The ghosts chase you when they see you.","change":null}'), {
    reply: 'The ghosts chase you when they see you.',
    change: null,
  });
  const t = parseCodeChat('```json\n{"reply":"I\'ll slow the ghosts down by 30%.","change":"In moveGhosts(), multiply ghost speed by 0.7."}\n```');
  assert.equal(t.change, 'In moveGhosts(), multiply ghost speed by 0.7.');
  assert.match(t.reply, /slow the ghosts/);
});

test('an empty or "null" change is no change, and an empty answer is an error', () => {
  assert.equal(parseCodeChat('{"reply":"Sure, which one?","change":""}').change, null);
  assert.equal(parseCodeChat('{"reply":"Sure, which one?","change":"null"}').change, null);
  assert.throws(() => parseCodeChat('{"reply":"","change":null}'), /empty reply/);
});

test('the chat sees the code, what the app is, and the conversation', () => {
  const p = codeChatPrompt('<html><script>function moveGhosts(){}</script></html>', 'A maze game.', [
    { role: 'user', text: 'the ghosts are too fast' },
    { role: 'assistant', text: 'Want me to slow them down?' },
  ], 'yes');
  assert.match(p, /function moveGhosts/);
  assert.match(p, /What the app is: A maze game\./);
  assert.match(p, /User: the ghosts are too fast\nvon mini: Want me to slow them down\?/);
  assert.match(p, /\n\nUser: yes$/);
  assert.match(CODE_CHAT_SYSTEM, /agree to something you offered/);
});

test('very large code is cut, not sent whole', () => {
  const p = codeChatPrompt(`<html>${'x'.repeat(300_000)}</html>`, 'A game.', [], 'hi');
  assert.ok(p.length < 200_000);
  assert.match(p, /rest of the code cut off/);
});
