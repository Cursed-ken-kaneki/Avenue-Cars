export const cleanFact = value => typeof value === 'string' && !/^(?:[-–—]+|n\/a|null|unknown|не указано)$/i.test(value.trim()) ? value.trim() : '';
export function extractFacts(value = '') {
  const s = String(value);
  const power = s.match(/\b(\d{2,4})\s*(?:kW|кВт)/i);
  const hp = s.match(/\b(\d{2,4})\s*(?:hp|hj|zs|л\.\s*с\.)/i);
  const drive = /\b(?:xdrive|quattro|4matic|awd|4wd|4x4|pilnpiedziņa)\b|nelikvedu|полный привод/i.test(s) ? 'Полный' : /\b(?:fwd|priekšpiedziņa)\b|esivedu|передний привод/i.test(s) ? 'Передний' : /\b(?:rwd|aizmugures piedziņa)\b|tagavedu|задний привод/i.test(s) ? 'Задний' : '';
  return {power: power ? power[1] + ' кВт' : hp ? hp[1] + ' л.с.' : '', drive};
}
export function normalizeFacts(raw) {
  const r = {...raw};
  for (const k of ['fuel','transmission','body','power','engine','drive','color','inspection',
        'gearDetail','description']) r[k] = cleanFact(r[k]);
  if (/^(?:e|электро|электричество|electric)$/i.test(r.engine) || /^(?:электро|electric|elekter)$/i.test(r.fuel)) {
    r.fuel = 'Электричество';
    if (!r.engine || /^e$/i.test(r.engine)) r.engine = 'Электродвигатель';
  }
  const inferred = extractFacts([r.model,r.engine,r.description].join(' '));
  r.power ||= inferred.power;
  r.drive ||= inferred.drive;
  return r;
}
