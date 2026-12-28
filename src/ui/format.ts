const formats = [0, 1, 2].map(
  (digits) =>
    new Intl.NumberFormat('cs-CZ', { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: 'always' }),
)

export const fmt = (value: number, digits: 0 | 1 | 2 = 0) => formats[digits]!.format(value)
