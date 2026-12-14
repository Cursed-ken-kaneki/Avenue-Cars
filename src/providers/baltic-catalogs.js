import { load } from 'cheerio';

function jsonScripts($, type) {
  return $(`script[type="${type}"]`).toArray().flatMap(element => {
    try {
      return JSON.parse($(element).text());
    } catch {
      return [];
    }
  });
}

function parseAutoportaal(html) {
  const $ = load(html);
  const items = [];
  for (const car of jsonScripts($, 'application/ld+json')) {
    if (car['@type'] !== 'Product' || !car.model || !car.brand?.name) continue;
    const offers = [car.offers].flat().filter(Boolean);
    const offer = offers.find(entry => entry.priceCurrency === 'EUR' && !/OutOfStock|SoldOut/.test(entry.availability));
    if (!offer) continue;
    const motor = car.vehicleEngine;
    const km = car.mileageFromOdometer;
    items.push({
      url: offer.url, brand: car.brand.name, model: car.model,
      price: Number(offer.price), year: Number(car.modelDate),
      mileage: km?.unitCode === 'KMT' ? Number(km.value ?? NaN) : null,
      power: motor?.enginePower?.unitCode === 'KWT' ? motor.enginePower.value + ' кВт' : '',
      engine: motor?.engineDisplacement?.unitCode === 'LTR' ? motor.engineDisplacement.value + ' L' : '',
      fuel: car.fuelType, body: car.bodyType, transmission: car.vehicleTransmission,
      images: [car.image].flat().filter(Boolean)
    });
  }
  return items;
}

function parseAutoplius(html) {
  const $ = load(html);
  return $('a.announcement-item').toArray().flatMap(element => {
    const card = $(element);
    const title = card.find('.announcement-title').text().trim()
      .match(/^(Land Rover|Alfa Romeo|Aston Martin|Lynk & Co|Great Wall|\S+)\s+(.+)$/i);
    if (!title) return [];
    const values = selector => card.find(selector + ' span').toArray()
      .map(node => $(node).text().trim().replace(/\s+/g, ' '));
    const header = values('.announcement-title-parameters');
    const specs = values('.announcement-parameters-block');
    const date = header.find(value => /^\d{4}(?:-\d\d)?$/.test(value));
    const price = card.find('.announcement-pricing-info > strong').first().text().trim().match(/^([\d\s]+)\s*€$/);
    const km = specs.find(value => /^[\d\s]+ km$/i.test(value));
    return [{
      url: card.attr('href'), brand: title[1], model: title[2],
      year: date ? Number(date.slice(0, 4)) : null,
      price: price ? Number(price[1].replace(/\s/g, '')) : null,
      mileage: km ? Number(km.replace(/\s|km/gi, '')) : null,
      body: header.find(value => value !== date),
      fuel: specs.find(value => /^(petrol|diesel|electric|hydrogen|hybrid|lpg)/i.test(value))?.split(',')[0],
      transmission: specs.find(value => /^(manual|automatic)$/i.test(value)),
      engine: specs.find(value => /\bkW\b|\bl\./i.test(value)),
      images: card.find('img.js-gallery-main-photo,.js-side-photos img').toArray()
        .map(img => $(img).attr('data-src') || $(img).attr('src')).filter(Boolean)
    }];
  });
}

function parseAutoke(html) {
  const $ = load(html);
  const links = new Map();
  $('.listing-title a[href]').each((_, node) => {
    const path = $(node).attr('href');
    if (/^\/et\/auto\/[\w%-]+\/[\da-f-]+$/i.test(path)) {
      links.set(path.split('/').pop(), 'https://www.autoke.ee' + path);
    }
  });
  const items = [];
  for (const state of jsonScripts($, 'application/json')) {
    for (const resource of Object.values(state)) {
      if (!Array.isArray(resource?.b?.content)) continue;
      for (const car of resource.b.content) {
        const url = links.get(car.uuid);
        if (!url || car.vehicleType !== 'CAR') continue;
        items.push({
          url, brand: car.brand, model: car.model, year: car.firstRegistrationYear,
          price: car.discountedPrice ?? car.price, mileage: car.mileage, image: car.photo,
          fuel: car.fuel?.split('.').pop().toLowerCase(),
          transmission: car.gearbox?.split('.').pop().toLowerCase()
        });
      }
    }
  }
  return items;
}

export const catalogs = [
  { key: 'autoportaal', label: 'Autoportaal', domain: 'autoportaal.ee', country: 'Эстония',
    homepage: 'https://autoportaal.ee/et/kasutatud-autod', parse: parseAutoportaal,
    listingPath: /^\/et\/kasutatud-autod\/\d+\/?$/ },
  { key: 'autoplius', label: 'Autoplius', domain: 'autoplius.lt', country: 'Литва',
    homepage: 'https://en.autoplius.lt/ads/used-cars', parse: parseAutoplius,
    listingPath: /^\/ads\/[\w-]+-\d+\.html$/ },
  { key: 'autoke', label: 'Autoke', domain: 'autoke.ee', country: 'Эстония',
    homepage: 'https://www.autoke.ee/et/autod', parse: parseAutoke,
    listingPath: /^\/et\/auto\/[\w%-]+\/[\da-f-]+$/i }
];
