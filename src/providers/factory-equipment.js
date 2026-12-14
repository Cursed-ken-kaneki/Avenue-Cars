// Store references separately from seller evidence. The year shown on a listing
// can be the first registration year rather than the manufacturer's model year.
const references = [
  {
    matches: car => car.brand === 'Volvo' && /^XC90(?:\s|$)/i.test(car.model) && car.year === 2020,
    keys: ['comfort:17', 'comfort:22'], title: 'Volvo XC90 · MY2020 · City Safety',
    url: 'https://www.volvocars.com/intl/media/models/xc90/2020/'
  },
  {
    matches: car => car.brand === 'Volvo' && /^XC90(?:\s|$)/i.test(car.model) && car.year === 2022,
    keys: ['comfort:22'], title: 'Volvo XC90 · MY2022 · City Safety',
    url: 'https://www.volvocars.com/en-qa/support/car/xc90/21w46/article/3ecaabd4c7ea7793c0a81f6f0b7a9421_f0a3f6fec7ecc288c0a81f6f68897f98_bd3160158449cb66c0a8015159b3a7b8/'
  },
  {
    matches: car => car.brand === 'Audi' && /^A6\b.*\bquattro\b/i.test(car.model),
    keys: ['exterior:4'], title: 'Audi · quattro',
    url: 'https://www.audi-mediacenter.com/en/more-than-40-years-of-quattro-14240'
  },
  {
    matches: car => car.brand === 'BMW' && /^X1\s+xDrive18d\b/i.test(car.model) && car.year >= 2012 && car.year <= 2014,
    keys: ['exterior:4'], title: 'BMW X1 xDrive18d',
    url: 'https://www.press.bmwgroup.com/global/article/detail/T0127683EN/specifications-of-the-new-bmw-x1-07/2012'
  }
];

export function factoryEquipment(car) {
  return references.filter(ref => ref.matches(car))
    .map(({ keys, title, url }) => ({ keys, title, url }));
}
