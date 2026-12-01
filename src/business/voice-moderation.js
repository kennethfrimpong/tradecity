import { api, busy, clear, clock, field, h, sheet, toast } from './kit.js';
import { pagination, rowLink, section, select, table } from './operations.js';

const sourceName = { street: 'Nearby voice', vendor: 'Vendor call' };
const durations = [[15, '15 minutes'], [60, '1 hour'], [1440, '1 day'], [10080, '7 days'], [43200, '30 days']];
const stateName = {
  new: 'Needs review',
  appeal: 'Appeal pending',
  dismiss: 'Dismissed',
  restrict: 'Restricted',
  expired: 'Expired',
  lifted: 'Lifted',
  upheld: 'Appeal upheld restriction',
};
function caseState(entry) {
  if (!entry.decision) return 'new';
  if (entry.appeal && !entry.appealDecision) return 'appeal';
  if (entry.appealDecision) return entry.appealDecision;
  return entry.decision === 'restrict' && Date.parse(entry.until) <= Date.now() ? 'expired' : entry.decision;
}
const chip = (label, tone = 'neutral') => h(`span.ops-local-status.ops-voice-${tone}`, label);

function review(entry, refresh) {
  const name = entry.targetName;
  const state = caseState(entry);
  const facts = [
    ['Reported account', `${name} · #${entry.targetId}`],
    ['Reporting account', `${entry.reporterName} · #${entry.reporterId}`],
    ['Context', `${sourceName[entry.source]} · ${entry.reference}`],
    ['Received', clock(entry.createdAt)],
    ['Other restrictions on this account', entry.priorRestrictions],
  ];
  if (entry.decision) facts.push(['Reviewed', `${clock(entry.decidedAt)} · Administrator #${entry.decidedBy}`]);
  if (entry.until) facts.push(['Original restriction expiry', clock(entry.until)]);
  if (entry.appealedAt) facts.push(['Appeal submitted', clock(entry.appealedAt)]);
  if (entry.appealAt) facts.push(['Appeal reviewed', `${clock(entry.appealAt)} · Administrator #${entry.appealBy}`]);
  const note = (label, value) => value ? h('div.ops-voice-note', h('strong', label), h('p', value)) : null;
  const action = h('select', { 'aria-label': 'Decision' });
  const duration = h('select', { 'aria-label': 'Restriction duration' },
    durations.map(([minutes, label]) => h('option', { value: minutes }, label)));
  const durationField = field('Restriction duration', duration);
  const reason = h('textarea', { 'aria-label': 'Reason', rows: 3, required: true, minLength: 5, maxLength: 1200 });
  const choices = state === 'appeal' ? [['upheld', 'Keep restriction'], ['lifted', 'Lift restriction']] :
    [['dismiss', 'Dismiss report'], ['restrict', 'Restrict account voice']];
  action.append(...choices.map(([value, label]) => h('option', { value }, label)));
  function updateAction() { durationField.hidden = action.value !== 'restrict'; }
  action.addEventListener('change', updateAction);
  updateAction();
  const save = h('button.primary', { type: 'submit' }, 'Save decision');
  const form = ['new', 'appeal'].includes(state) ? h('form.stack.ops-voice-decision', { onsubmit: event => {
    event.preventDefault();
    busy(save, async () => {
      await api(`/admin/voice/cases/${entry.id}/decision`, { method: 'POST', body: {
        action: action.value,
        reason: reason.value.trim(),
        ...(action.value === 'restrict' ? { minutes: Number(duration.value) } : {}),
      } });
      dialog.close();
      toast('Decision saved.');
      await refresh();
    }).catch(() => {});
  } }, field('Decision', action), durationField,
  field('Reason', reason, state === 'appeal' ? 'The account can read your appeal decision.' : 'The account can read the reason for a restriction.'),
  h('div.actions', save)) : null;
  const dialog = sheet(`Voice case · ${entry.category}`, h('div.stack',
    h('div', chip(stateName[state], state === 'appeal' || state === 'new' ? 'pending' : 'neutral')),
    h('dl.ops-voice-facts', facts.map(([label, value]) => h('div', h('dt', label), h('dd', value)))),
    note('Report details', entry.details), note('Decision reason', entry.decisionReason),
    note('Appeal', entry.appeal), note('Appeal decision reason', entry.appealReason), form));
}

export async function voiceModeration(target) {
  const directory = h('div', h('p.empty', { role: 'status' }, 'Loading shop voice desks…'));
  const caseTable = h('div', h('p.empty', { role: 'status' }, 'Loading cases…'));
  let state = 'pending', source = 'all', page = 1, revision = 0;
  const refresh = () => loadCases().catch(error => toast(error.message, 'error'));
  const toolbar = h('div.ops-table-toolbar', select('Case status', state,
    [['pending', 'Needs review'], ['closed', 'Reviewed'], ['all', 'All statuses']], value => { state = value; page = 1; refresh(); }),
  select('Voice channel', source, [['all', 'All channels'], ['street', 'Nearby voice'], ['vendor', 'Vendor calls']],
    value => { source = value; page = 1; refresh(); }));
  clear(target,
    section('Voice cases', chip('Report details only'), toolbar, caseTable),
    section('Vendor voice pilot', null, directory));
  async function loadCases() {
    const request = ++revision;
    const result = await api(`/admin/voice/cases?${new URLSearchParams({ state, source, page })}`);
    if (request !== revision) return;
    if (!result.cases.length && page > 1) { page -= 1; return loadCases(); }
    clear(caseTable, table('Voice cases', ['Reported account', 'Channel', 'Category', 'Received', 'Status'], result.cases.map(entry => {
      const caseStatus = caseState(entry);
      return [
        h('div.ops-cell-stack', rowLink(entry.targetName, () => review(entry, refresh)), h('small.muted', `Account #${entry.targetId}`)),
        sourceName[entry.source], entry.category, clock(entry.createdAt),
        chip(stateName[caseStatus], caseStatus === 'appeal' || (caseStatus === 'new' && entry.category === 'Threats') ? 'pending' : 'neutral'),
      ];
    }), 'No cases match these filters.'),
    pagination(result, result.cases.length, value => { page = value; refresh(); }));
  }
  async function loadDesks() {
    const { vendors, available } = await api('/admin/vendor-voice');
    clear(directory,
      h('p.ops-voice-directory-note.muted', available ? 'Opted-in shops can staff their own queue and respond to shopper messages.' : 'Live calls are unavailable. Opted-in shops can still answer shopper messages.'),
      table('Vendor voice desks', ['Store', 'Pilot access', 'Live desk', 'Action'], vendors.map(vendor => {
        const change = h('button.secondary', { type: 'button', onclick: () => {
          busy(change, async () => {
            await api(`/admin/vendor-voice/${vendor.id}`, { method: 'PUT', body: { enabled: !vendor.enabled } });
            await loadDesks();
            toast(vendor.enabled ? 'Voice pilot disabled for this shop.' : 'Voice pilot enabled for this shop.');
          }).catch(() => {});
        } }, vendor.enabled ? 'Disable desk' : 'Enable desk');
        return [vendor.name, vendor.enabled ? 'Enabled' : 'Disabled', vendor.online && available ? chip('On duty', 'good') : 'Offline', change];
      }), 'No live stores are available.'));
  }
  await Promise.all([
    loadCases().catch(error => clear(caseTable, h('p.empty', { role: 'alert' }, error.message))),
    loadDesks().catch(error => clear(directory, h('p.empty', { role: 'alert' }, error.message))),
  ]);
}
