import { load } from 'cheerio';

export const npAutod = {
  key: 'npautod',
  parse: parseNpAutod,
  label: 'NP Autod',
  domain: 'npautod.ee',
  country: 'Эстония',
  homepage: 'https://npautod.ee/en/auto/'
};

function integer(text, suffix) {
  const digits = text.replace(/\s/g, '').match(new RegExp('^(\\d+)' + suffix + '$', 'i'));
  return digits ? Number(digits[1]) : null;
}

export function parseNpAutod(html) {
  const $ = load(html);
  const items = new Map();
  for (const element of $('section.similar-car')) {
    const card = $(element);
    const link = card.find('.similar-car__title-car-link').first();
    const url = link.attr('href');
    if (!/^https:\/\/npautod\.ee\/en\/auto\/[a-z\d-]+\/$/i.test(url || '')) continue;
    const title = link.text().trim().match(/^(Land Rover|Alfa Romeo|\S+)\s+(.+)$/i);
    if (!title) continue;
    const specs = new Map();
    card.find('.similar-car-descr-list__title').each((_, label) => {
      specs.set($(label).text().trim(), $(label).next().text().trim());
    });
    const field = icon => card.find('.similar-car-descr-list .' + icon).first().parent().text().trim();
    const image = card.find('.similar-car__img-wrapper img').first();
    items.set(url, {
      url, brand: title[1], model: title[2],
      year: integer(field('flaticon-car-steering-wheel'), ''),
      mileage: integer(field('flaticon-speedometer'), 'km'),
      price: integer(card.find('.similar-car__cost').first().text(), '€'),
      fuel: field('flaticon-sports-car'), transmission: field('flaticon-gearshift'),
      body: specs.get('Body'), engine: specs.get('Engine'),
      image: image.attr('data-src') || image.attr('src')
    });
  }
  if (!items.size) throw Error('NP Autod: no listing cards found');
  return [...items.values()];
}
