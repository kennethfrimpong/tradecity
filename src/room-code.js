import { normalizeRoomCode } from '../server/room-names.mjs';
import { h } from './business/kit.js';

export function roomCodeForm(join) {
  const input = h('input', {
    name: 'code', placeholder: 'ABCD-2345', maxLength: 12, autocapitalize: 'characters',
    autocomplete: 'off', required: true, 'aria-label': 'Room code',
  });
  input.spellcheck = false;
  const status = h('small.room-code-status', { role: 'status' });
  const button = h('button', { type: 'submit' }, 'Join room');
  const form = h('form.room-code-form', { onsubmit(event) {
    event.preventDefault();
    const code = normalizeRoomCode(input.value);
    if (!code) { status.textContent = 'Enter the eight characters in your room code.'; return; }
    status.textContent = '';
    join(code, status, button);
  } }, h('label', 'Room code', input), button, status);
  return form;
}

export function roomCodeLink(href, code) {
  const url = new URL(href, location.href);
  url.searchParams.delete('ohmygamePlaytest');
  url.hash = new URLSearchParams({ roomCode: code });
  return url.href;
}
