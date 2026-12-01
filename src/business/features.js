import { api, busy, clear, field, h, toast } from './kit.js';
import { section } from './operations.js';

const controls = {
  ordering: ['New orders', 'Pause checkout platform-wide. Vendors can still fulfill existing orders.'],
  nearbyVoice: ['Nearby voice', 'Enable or close nearby voice on the street.'],
  vendorVoice: ['Vendor calls', 'Pause private calls across shop voice desks. Shoppers can still send a message.'],
  multiplayer: ['Shared streets', 'Enable or pause multiplayer rooms. Players can still explore solo.'],
};

export async function platformFeatures(target) {
  const { features } = await api('/features');
  clear(target, h('div.ops-system-layout', Object.entries(controls).filter(([key]) => features[key]).map(([key, [label, description]]) => {
    const feature = features[key];
    const enabled = h('input', { type: 'checkbox', checked: feature.enabled });
    const message = h('textarea', { rows: 2, maxLength: 220, value: feature.message });
    const cap = h('input', { type: 'number', min: 1, max: 1000, value: feature.maxOpenOrders ?? '' });
    const save = h('button.primary', { type: 'submit' }, 'Save');
    return section(label, null, h('form.stack.ops-capacity', { onsubmit: event => {
      event.preventDefault();
      busy(save, async () => {
        await api(`/admin/features/${key}`, { method: 'PUT', body: { enabled: enabled.checked,
          message: message.value, ...(key === 'ordering' ? { maxOpenOrders: cap.value ? cap.valueAsNumber : null } : {}) } });
        toast(label + ' updated.');
      }).catch(() => {});
    } }, h('p.muted', description), h('label', enabled, ' Enabled'),
    field('Optional message to players', message), key === 'ordering' ? field('Maximum open orders per store', cap, 'Leave blank for no platform cap.') : null,
    h('div.actions', save)));
  })));
}
