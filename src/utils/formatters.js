/**
 * Utilitaires de formatage et de validation
 */

export function formatPrice(amount, currency = 'FCFA') {
  if (amount === undefined || amount === null || Number.isNaN(Number(amount))) {
    return `0 ${currency}`;
  }
  const rounded = Math.round(Number(amount));
  const formatted = rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${formatted} ${currency}`;
}

export function formatFCFA(amount) {
  return formatPrice(amount, 'FCFA');
}

export function formatDateTime(isoString, lang = 'fr') {
  if (!isoString) return '';
  try {
    return new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'fr-FR', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}

export function validateArticleForm({ name, price, stock }) {
  const errors = {};

  if (!name || !name.trim()) {
    errors.name = "Le nom de l'article est obligatoire.";
  } else if (name.trim().length < 2) {
    errors.name = 'Le nom doit comporter au moins 2 caractères.';
  }

  const numPrice = Number(price);
  if (price === '' || price === null || price === undefined || Number.isNaN(numPrice)) {
    errors.price = 'Veuillez indiquer un prix valide.';
  } else if (!Number.isFinite(numPrice) || numPrice <= 0) {
    errors.price = 'Le prix doit être supérieur à 0.';
  }

  const numStock = Number(stock);
  if (stock === '' || stock === null || stock === undefined || Number.isNaN(numStock)) {
    errors.stock = 'Veuillez indiquer la quantité en stock.';
  } else if (!Number.isInteger(numStock) || numStock < 0) {
    errors.stock = 'Le stock doit être un entier positif ou zéro (ex: 0, 5, 20).';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}
