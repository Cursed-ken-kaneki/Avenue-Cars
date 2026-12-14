import { equipmentGroups, normalizeEquipment } from './equipment-data.js';

const statuses = {
  yes: { symbol: '✓', label: 'Указано продавцом' },
  factory: { symbol: '◇', label: 'По данным производителя' },
  no: { symbol: '○', label: 'Не отмечено' },
  unknown: { symbol: '?', label: 'Нет данных' }
};

function renderOption(label, value, referenced) {
  const state = value === true ? 'yes' : referenced ? 'factory' : value === false ? 'no' : 'unknown';
  const status = statuses[state];
  const safeLabel = label.replaceAll('&', '&amp;').replaceAll('<', '&lt;');

  return `
    <li class="eq-${state}">
      <i aria-label="${status.label}">${status.symbol}</i>
      <span>${safeLabel}</span>
    </li>`;
}

function renderGroup(group, values, factoryKeys) {
  const confirmed = group.items.filter((_, i) => values[group.id + ':' + i] === true).length;
  return `
    <details class="equipment-group equipment-accordion" name="vehicle-equipment">
      <summary>
        <span class="equipment-group-icon" aria-hidden="true">${({comfort:'⚙',exterior:'◇',interior:'▣',steering:'◉',seats:'▤',lights:'☼',mirrors:'◫',safety:'✓',media:'♫'})[group.id] || '•'}</span>
        <span class="equipment-group-title">
          <strong>${group.title}</strong>
          <small>${confirmed} из ${group.items.length} опций</small>
        </span>
        <span class="equipment-chevron" aria-hidden="true">⌄</span>
      </summary>
      <ul>
        ${group.items.map((label, i) => renderOption(label, values[group.id + ':' + i], factoryKeys.has(group.id + ':' + i))).join('')}
      </ul>
    </details>`;
}

export function equipmentHTML(raw, references = []) {
  const factoryKeys = new Set(references.flatMap(ref => ref.keys));
  const values = normalizeEquipment(raw);
  const count = Object.values(values).filter(Boolean).length;
  const total = equipmentGroups.reduce((sum, group) => sum + group.items.length, 0);
  const note = Object.keys(values).length
    ? 'Неотмеченные опции не подтверждены продавцом.'
    : 'Комплектация пока не получена из объявления.';

  return `
    <section class="listing-panel equipment-panel">
      <div class="section-top">
        <div>
          <p class="sr-eyebrow">02 / ОСНАЩЕНИЕ</p>
          <h2>Комплектация автомобиля</h2>
        </div>
        <span class="equipment-count">${count} / ${total}</span>
      </div>
      <div class="equipment-legend">
        ${Object.entries(statuses).filter(([state]) => state !== 'factory' || references.length).map(([state, status]) => `
          <span>
            <i class="eq-${state}">${status.symbol}</i>
            ${status.label}
          </span>`).join('')}
      </div>
      <p class="equipment-note">${note}</p>
      ${references.length ? `<aside class="factory-equipment">
        <strong>Справка производителя</strong>
        <p>Оснащение для указанной версии или модельного года. Сверьте версию, модельный год и фактическую комплектацию конкретного автомобиля.</p>
        ${references.map(ref => `<a href="${ref.url}" target="_blank" rel="noopener noreferrer">${ref.title} ↗</a>`).join('')}
      </aside>` : ''}
      <div class="equipment-grid">
        ${equipmentGroups.map(group => renderGroup(group, values, factoryKeys)).join('')}
      </div>
    </section>`;
}
