import { equipmentGroups } from '../../public/js/equipment-data.js';
const plain = html => html.replace(/<[^>]*>/g,'').replace(/&nbsp;|&#160;/g,' ').replace(/&quot;/g,
    '"').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
const groupNames = {'Комплектация':'comfort', 'Салон':'interior','Руль':'steering','Сидения':'seats',
    'Свет':'lights','Зеркала':'mirrors','Безопасность':'safety','Hi-Fi':'media'};
export function parseEquipment(html) {
  const block = html.match(/<div\b[^>]*id=["']msg_div_spec["'][^>]*>([\s\S]*?)<\/table>/i)?.[1];
  if (!block) return {};
  const result = {};
  let equipmentCount=0;
  for (const match of block.matchAll(/<div\b[^>]*class=["']auto_c_head["'][^>]*>([\s\S]*?)<\/div>([\s\S]*?)(?=<div\b[^>]*class=["']auto_c_head["']|<\/td>|$)/gi)) {
    const title = plain(match[1]);
    const id = title === 'Комплектация' ? (++equipmentCount === 1 ? 'comfort' : 'exterior') : groupNames[title];
    const group = equipmentGroups.find(g=>g.id===id);
    if (!group) continue;
    for (const line of match[2].split(/<br\s*\/?>/gi)) {
      const label = plain(line);
      const index = group.items.indexOf(label);
      if (index >= 0) result[id+':'+index] = /<b\b[^>]*class=["']auto_c["']/i.test(line);
    }
  }
  return result;
}
