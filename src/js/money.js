// Деньги: общий модуль для сборки и браузера.

// Переводит цену в центы.
export function toCents(amount) {
	return Math.round(Number(amount) * 100)
}

// Добавляет разделители тысяч.
function groupInteger(integer, separator) {
	return integer.replace(/\B(?=(\d{3})+(?!\d))/g, separator)
}

// Форматирует сумму без знака валюты.
export function formatAmount(amountInBaseCurrency, currency, config) {
	const currencyDefinition = config.currencies[currency]
	if (!currencyDefinition) {
		throw new Error(`Неизвестная валюта: ${currency}`)
	}

	const rate = config.rates[currency]
	if (!rate) {
		throw new Error(`Нет курса для валюты: ${currency}`)
	}

	let convertedAmount = amountInBaseCurrency * rate
	if (currencyDefinition.roundTo) {
		convertedAmount =
			Math.round(convertedAmount / currencyDefinition.roundTo) * currencyDefinition.roundTo
	}

	const decimals = currencyDefinition.decimals ?? 0
	const [integer, fraction] = convertedAmount.toFixed(decimals).split('.')
	const grouped = groupInteger(integer, currencyDefinition.groupSeparator ?? '\u00a0')

	return fraction ? `${grouped}${currencyDefinition.decimalSeparator ?? '.'}${fraction}` : grouped
}

// Добавляет знак валюты.
function withCurrencySymbol(amount, currency, currencyDefinition, config) {
	const override = config.symbolsByLanguage?.[config.lang]?.[currency]
	const symbol = override ?? currencyDefinition.symbol

	if (currencyDefinition.position === 'before') {
		return `${symbol}${amount}`
	}

	return `${amount}${currencyDefinition.space === false ? '' : '\u00a0'}${symbol}`
}

// Форматирует одиночную цену.
export function formatMoney(amountInCents, currency, config) {
	const currencyDefinition = config.currencies[currency]
	const amount = formatAmount(amountInCents / 100, currency, config)
	return withCurrencySymbol(amount, currency, currencyDefinition, config)
}

// Форматирует диапазон цен.
export function formatRange(minCents, maxCents, currency, config) {
	const currencyDefinition = config.currencies[currency]
	const minAmount = formatAmount(minCents / 100, currency, config)
	const maxAmount = formatAmount(maxCents / 100, currency, config)
	return withCurrencySymbol(`${minAmount} – ${maxAmount}`, currency, currencyDefinition, config)
}
