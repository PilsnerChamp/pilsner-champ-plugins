#!/usr/bin/env node
// unslop — Stop hook that sends a dashed reply back for one rewrite.
//
// The voice forbids em and en dashes, and the rules plus the per-turn reminder
// hold that for the model's own prose. A reply that quotes a dashed line still
// carries the dash, so a rule the model reads is not enough. When unslop mode
// is on, this hook blocks a final reply that holds an em dash (U+2014) or en
// dash (U+2013) outside fenced and inline code, and asks for the whole reply
// again without them.
//
// It blocks at most once per turn: the retry arrives with stop_hook_active
// set, and the hook lets it through whatever it holds. Hyphens are not
// policed, since a list item or a compound word would trip them. Any error
// ends the script silently with exit code 0, as in the other unslop hooks.

const { readFlag, getFlagPath } = require('./unslop-config');

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  try {
    const data = JSON.parse(input);
    if (data.stop_hook_active || !readFlag(getFlagPath(data))) return;
    const prose = String(data.last_assistant_message || '')
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/`[^`\n]*`/g, ' ');
    const n = (prose.match(/[–—]/g) || []).length;
    if (!n) return;
    process.stdout.write(JSON.stringify({
      decision: 'block',
      reason: `Your reply has ${n} em or en dash${n > 1 ? 'es' : ''}, which the voice forbids. Write the whole reply again without them: end the sentence or use a comma instead. Do not mention this correction.`,
    }));
  } catch (e) {
    // Silent fail
  }
});
