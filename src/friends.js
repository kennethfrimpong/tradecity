import { api, h, signInCard } from './business/kit.js';
import { roomCodeLink } from './room-code.js';
import './friends.css';

function friendHandle(value) {
  let raw=value.trim();
  if(/^https?:/i.test(raw)){
    try {
      const link=new URL(raw);
      if(link.origin!==location.origin)return '';
      raw=link.searchParams.get('friend')??'';
    } catch { return ''; }
  }
  return /^@?[A-Za-z0-9_]{1,24}$/.test(raw)?raw.replace(/^@/,''):'';
}

export function openFriends(dialog, { room = () => null, username = '' } = {}) {
  const body = h('div.friends-content');
  const status = h('p.friends-status', { role:'status' });
  const title = h('h2', { id:'friends-title' }, 'Friends');
  let currentTab = 'friends', busy = false, firstView=true;
  dialog.setAttribute('aria-labelledby', title.id);
  dialog.replaceChildren(h('header.player-panel-header', title,
    h('button.player-secondary', { type:'button', onclick:() => dialog.close() }, 'Close')), status, body);
  dialog.showModal();

  function action(label, run) {
    return h('button.player-secondary', { type:'button', onclick:run }, label);
  }

  function form(label, input, submitLabel, submit, extra) {
    return h('form.friends-form', { onsubmit(event) {
      event.preventDefault();
      void submit();
    } }, h('label', label, input), extra,
    h('button.district-primary', { type:'submit' }, submitLabel));
  }

  async function change(path, method, payload, message) {
    if (busy) return;
    busy = true;
    body.inert = true;
    status.textContent = 'Saving…';
    try {
      await api(path, { method, body:payload });
      await refresh(message);
    } catch (error) {
      status.textContent = error.message;
    } finally {
      busy = false;
      body.inert = false;
    }
  }

  function render(data) {
    const profile = data.profile;
    const handle = h('input', {
      required:true, minLength:1, maxLength:24, pattern:'[A-Za-z0-9_]{1,24}',
      autocapitalize:'none', autocomplete:'off', value:profile?.handle ?? '', placeholder:'your_username',
    });
    const requests = h('input', { type:'checkbox', checked:profile?.allowRequests ?? true });
    const settings = form('Your username · 4–24 characters unless reserved', handle, profile ? 'Save settings' : 'Create username',
      () => change('/friends/profile','PUT',{ handle:handle.value, allowRequests:requests.checked },'Friends settings saved.'),
      h('label.friends-checkbox', requests, 'Accept friend requests'));
    if (!profile) {
      body.replaceChildren(h('p', 'Choose a username so friends can find you.'), settings);
      return;
    }

    const link=new URL('/',location.origin);
    link.searchParams.set('friend',profile.handle);
    const share=action('Copy friend link',async()=>{
      try {
        await navigator.clipboard.writeText(link.href);
        status.textContent='Link copied. Share it with your friend.';
      } catch {
        const manual=h('input',{readOnly:true,value:link.href,'aria-label':'Your friend link'});
        status.replaceChildren(manual);
        manual.select();
      }
    });
    const identity=h('div.friends-share',h('strong','@'+profile.handle),share,
      action('Refresh',()=>{username=lookup.value;firstView=true;void refresh();}));
    const lookup = h('input', { required:true, minLength:1, maxLength:256, autocapitalize:'none', autocomplete:'off', value:username, placeholder:'@username or friend link' });
    const add = form('Add a friend', lookup, 'Send request', () => {
      const handle=friendHandle(lookup.value);
      if(!handle){status.textContent='Enter a username or a TradeCity friend link.';return;}
      currentTab = 'requests';
      username = '';
      return change('/friends/requests','POST',{handle},'Friend request sent.');
    });
    const incoming = data.connections.filter(friend => friend.state === 'incoming');
    if(firstView){
      if(incoming.length)currentTab='requests';
      firstView=false;
    }
    const tabs = h('div.friends-tabs', { role:'group', 'aria-label':'Manage friends' },
      [['friends','Friends'],['requests',`Requests${incoming.length ? ` (${incoming.length})` : ''}`],['blocked','Blocked']].map(([id, label]) =>
        h('button.player-secondary', { type:'button', 'aria-pressed':String(id===currentTab), onclick() {
          currentTab = id;
          username = lookup.value;
          render(data);
          body.querySelector('.friends-tabs [aria-pressed=true]')?.focus();
        } }, label)));
    const getPath = person => `/friends/${encodeURIComponent(person.handle)}`;
    const chosen = data.connections.filter(person => currentTab === 'friends' ? person.state === 'friend' : person.state !== 'friend');
    const list = h('ul.friends-list', currentTab === 'blocked'
      ? data.blocked.map(person => h('li', h('strong', '@'+person.handle), action('Unblock', () =>
        change(getPath(person)+'/block','PUT',{blocked:false},'Player unblocked.'))))
      : chosen.map(person => {
        const path = getPath(person), code = room()?.code;
        return h('li', h('span.friends-person', h('strong',person.name), h('small','@'+person.handle)),
          h('div.friends-actions',
            person.state === 'incoming' && action('Accept', () => change(path+'/accept','POST',{},'Friend added.')),
            person.state === 'friend' && code && action('Invite to room', () => change(path+'/invite','POST',{roomCode:code},'Room invite sent.')),
            action(person.state === 'friend' ? 'Remove' : person.state === 'incoming' ? 'Decline' : 'Cancel request',
              () => change(path,'DELETE',undefined, person.state === 'friend' ? 'Friend removed.' : 'Request cleared.')),
            action('Block', () => change(path+'/block','PUT',{blocked:true},'Player blocked.'))));
      }));
    const invites = data.invites.length ? h('section.friends-invites', h('h3','Room invites'),
      h('ul.friends-list', data.invites.map(invite => {
        const start = new URL('.', location.href);
        start.search = new URLSearchParams({ city:'tradecity', enter:'1', online:'1' });
        return h('li', h('span.friends-person',h('strong',invite.name), h('small','Invited you to their room')),
          h('a.player-secondary', { href:roomCodeLink(start,invite.roomCode) }, 'Join room'));
      }))) : null;
    const placeholder = { friends:'Your friends will appear here.', requests:'No pending requests.', blocked:'No blocked players.' };
    body.replaceChildren(identity, invites, add, tabs, list.childElementCount ? list : h('p', placeholder[currentTab]),
      h('details.friends-settings', h('summary','Friends settings'), settings));
  }

  async function refresh(message = '') {
    try {
      const data = await api('/friends');
      if (!dialog.open || !dialog.contains(body)) return;
      render(data);
      status.textContent = message;
    } catch (error) {
      if (!dialog.open || !dialog.contains(body)) return;
      if (error.status !== 401) { status.textContent = error.message; return; }
      status.textContent = '';
      const { preview, emailSignIn } = await api('/auth/me').catch(() => ({}));
      if (!dialog.open || !dialog.contains(body)) return;
      if (preview && !emailSignIn) body.replaceChildren(h('p','Use a demo account to try Friends in the preview.'),
        action('Continue with a demo account', () => change('/auth/guest','POST',{},'Signed in.')));
      else signInCard(body, { emailOnly:Boolean(emailSignIn), title:'Sign in', intro:'Send requests and keep your friends across devices.', onSignedIn:() => refresh() });
    }
  }

  status.textContent = 'Loading friends…';
  void refresh();
}
