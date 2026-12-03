#!/usr/bin/env node
// unslop — UserPromptSubmit hook.
//
// 1. /unslop commands (see unslop-commands.js): bare lists the aliases, `on`
//    writes the flag, `off` deletes it, `refresh` re-emits the full
//    instruction payload. The prompt falls through to the model either way,
//    and commands/unslop.md tells it to print the injected block verbatim.
// 2. Natural-language activation/deactivation:
//    "stop unslop" / "unslop off" (and disable/deactivate/turn off + unslop),
//    or "normal mode" as the whole prompt → delete flag. "activate unslop" / "unslop mode on"
//    (and enable/turn on/start + unslop) → write flag. Only a short
//    typed prompt counts; see routeNaturalToggle in unslop-commands.js.
// 3. Per-turn reinforcement: when flag is set, emit the "## Every turn"
//    section of ai-docs/voice.md so the model keeps the voice even after other
//    plugins inject competing style instructions mid-conversation.
//    UNSLOP_REMINDER=off silences it, and aliases and commands still work. A
//    prompt that starts with <task-notification> is a background-task event
//    and gets none.
//    `/unslop refresh` gets none either, since its payload already carries
//    that section.
// 4. Aliases (scr, foc, bro, ref, kiss, grill with eli/ascii modifiers): when the prompt's first
//    token is an alias, inject its expansion. Independent of the mode flag,
//    since an alias is a request, not a voice rule. See unslop-aliases.js.

const fs = require('fs');
const { safeWriteFlag, readFlag, getFlagPath } = require('./unslop-config');
const { routeAlias, formatAliasContext } = require('./unslop-aliases');
const {
  routeUnslopCommand, routeNaturalToggle, formatHelpBlock, formatToggleBlock, formatRefreshBlock, formatInvalidBlock,
} = require('./unslop-commands');
const { buildPayload, loadReminder } = require('./unslop-payload');

// The per-turn reminder is the "## Every turn" section of ai-docs/voice.md.
const REMINDER = loadReminder();

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  try {
    const data = JSON.parse(input);
    // Per-project flag, resolved from the hook payload (see unslop-config.js).
    const flagPath = getFlagPath(data);
    const flagOff = () => { try { fs.unlinkSync(flagPath); } catch (e) {} };
    const flagOn = () => safeWriteFlag(flagPath, 'full');
    const prompt = (data.prompt || '').trim();
    const parts = [];
    let payloadEmitted = false;

    const command = routeUnslopCommand(prompt);
    if (command) {
      switch (command.kind) {
        case 'on':
          flagOn();
          parts.push(formatToggleBlock(true));
          break;
        case 'off':
          flagOff();
          parts.push(formatToggleBlock(false));
          break;
        case 'refresh': {
          flagOn();
          const payload = buildPayload();
          parts.push(payload);
          parts.push(formatRefreshBlock(payload.split(/\s+/).length));
          payloadEmitted = true;
          break;
        }
        case 'invalid':
          parts.push(formatInvalidBlock(command.verb));
          break;
        default:
          parts.push(formatHelpBlock(Boolean(readFlag(flagPath))));
      }
    } else {
      const toggle = routeNaturalToggle(prompt);
      // A typed toggle confirms like the command does. Without the block a
      // model that reaches for /unslop finds nothing and reports a dead hook.
      if (toggle === 'off') { flagOff(); parts.push(formatToggleBlock(false)); }
      else if (toggle === 'on') { flagOn(); parts.push(formatToggleBlock(true)); }
    }

    // Per-turn reinforcement. readFlag whitelist-validates contents — null on
    // missing/symlink/oversized/garbage flag, so untrusted bytes never reach
    // model context. A <task-notification> turn is a background-task event, not
    // a user prompt, so it gets no reminder. A refresh skips it too, so
    // the "## Every turn" section is not emitted twice.
    const activeMode = readFlag(flagPath);
    const eventTurn = prompt.startsWith('<task-notification>');
    if (activeMode && !eventTurn && !payloadEmitted && process.env.UNSLOP_REMINDER !== 'off') parts.push(REMINDER);

    const alias = routeAlias(prompt);
    if (alias) parts.push(formatAliasContext(alias));

    if (parts.length) {
      process.stdout.write(JSON.stringify({
        hookSpecificOutput: {
          hookEventName: 'UserPromptSubmit',
          additionalContext: parts.join('\n\n'),
        },
      }));
    }
  } catch (e) {
    // Silent fail
  }
});
