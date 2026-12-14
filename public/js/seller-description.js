const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
})[char]);

function paragraphs(text) {
  return String(text)
    .split(/\n\s*\n/)
    .filter(part => part.trim())
    .map(part => `<p class="listing-description">${escapeHTML(part.trim())}</p>`)
    .join('\n');
}

export function sellerDescriptionHTML(car) {
  const original = car.originalDescription || '';
  const translated = car.translatedDescription || '';
  const body = translated || original;
  if (!body) {
    return '<p class="muted">Описание продавца пока не получено из объявления.</p>';
  }

  const note = translated
    ? car.translationStatus === 'original_ru'
      ? 'Оригинальное описание на русском языке.'
      : car.translationLanguage === 'et' ? 'Tõlge eesti keelde.' : 'Перевод на русский язык.'
    : 'Оригинал продавца. Серверный переводчик пока не успел подготовить перевод.';

  return `
    <div class="translated-description">
      <div class="seller-paragraphs">
        ${paragraphs(body)}
      </div>
      <p class="seller-language-note">${note}</p>
      ${car.descriptionIsPreview ? '<p class="muted">Фрагмент объявления. Полный текст доступен в оригинале.</p>' : ''}
      ${translated && original && translated !== original ? `
        <details class="seller-original">
          <summary>Показать оригинал</summary>
          ${paragraphs(original)}
        </details>` : ''}
    </div>`;
}
