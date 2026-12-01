const key = 'tradecity.voice.invite';
const format = /^invite\.[a-f0-9-]{36}\.(\d{13})\.[\w-]{43}$/;

export function voiceInvitation(value = '') {
  let token = value.trim();
  if (!format.test(token)) {
    try { token = new URLSearchParams(new URL(token).hash.slice(1)).get('voice') ?? ''; }
    catch { return null; }
  }
  const expiry = format.exec(token)?.[1];
  return Number(expiry) > Date.now() ? token : null;
}

export function readVoiceInvitation() {
  const fragment = new URLSearchParams(location.hash.slice(1));
  if (fragment.has('voice')) {
    const invite = voiceInvitation(fragment.get('voice'));
    if (invite) sessionStorage.setItem(key, invite);
    else sessionStorage.removeItem(key);
    return invite;
  }
  return voiceInvitation(sessionStorage.getItem(key) ?? '');
}

export function keepVoiceInvitation(source) {
  const invite = voiceInvitation(source);
  if (invite) sessionStorage.setItem(key, invite);
  return invite;
}
