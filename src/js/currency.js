// Обновляет приблизительные цены по курсам.
import { formatRange } from './money.js'

const RATES_CACHE_KEY = 'hosted-rates-v1'

export function initCurrency() {
	const priceDataElement = document.getElementById('price-data')
	if (!priceDataElement) return

	let priceData
	try {
		priceData = JSON.parse(priceDataElement.textContent)
	} catch {
		return
	}

	const createMoneyConfig = (rates) => ({
		base: priceData.base,
		rates: { [priceData.base]: 1, ...rates },
		currencies: priceData.currencies,
		lang: priceData.lang,
		symbolsByLanguage: priceData.symbolsByLanguage,
	})

	function applyRates(rates) {
		const moneyConfig = createMoneyConfig(rates)

		document.querySelectorAll('[data-price-range]').forEach((priceElement) => {
			const currencyCode = priceElement.dataset.currency
			if (!currencyCode || !moneyConfig.currencies[currencyCode]) return

			priceElement.textContent = formatRange(
				priceData.prices.monthlyFromCents,
				priceData.prices.monthlyToCents,
				currencyCode,
				moneyConfig
			)
		})
	}

	let cachedRates = null
	try {
		cachedRates = JSON.parse(localStorage.getItem(RATES_CACHE_KEY) || 'null')
	} catch {
		cachedRates = null
	}

	const isCacheValid =
		cachedRates &&
		cachedRates.base === priceData.base &&
		cachedRates.rates &&
		priceData.needed.every((currencyCode) => cachedRates.rates[currencyCode]) &&
		Date.now() - cachedRates.savedAt < priceData.refreshHours * 3600 * 1000

	if (cachedRates && cachedRates.base === priceData.base && cachedRates.rates) {
		applyRates(cachedRates.rates)
	}

	if (isCacheValid) return

	const ratesUrl = priceData.apiUrl.replace('{base}', priceData.base)

	fetch(ratesUrl)
		.then((response) => response.json())
		.then((responseData) => {
			if (responseData.result !== 'success' || !responseData.rates) {
				throw new Error('Unexpected rates response')
			}

			const rates = {}
			for (const currencyCode of priceData.needed) {
				const exchangeRate = responseData.rates[currencyCode]
				if (!exchangeRate) throw new Error(`Missing rate: ${currencyCode}`)
				rates[currencyCode] = exchangeRate
			}

			try {
				localStorage.setItem(
					RATES_CACHE_KEY,
					JSON.stringify({ savedAt: Date.now(), base: priceData.base, rates })
				)
			} catch {
				// Хранилище может быть недоступно.
			}

			applyRates(rates)
		})
		.catch(() => {
			// Оставляем значения из HTML.
		})
}
