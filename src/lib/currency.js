export const BASE_CURRENCY = 'BYN';

export const FX_RATES_TO_BYN = {
  BYN: 1,
  USD: 3.25,
  EUR: 3.5,
  RUB: 0.035,
};

export function convertToBYN(amount, currency = 'BYN') {
  const rate = FX_RATES_TO_BYN[currency] ?? 1;
  return Number(amount) * rate;
}

export function formatCurrency(code = 'BYN') {
  return FX_RATES_TO_BYN[code] ? code : 'BYN';
}
