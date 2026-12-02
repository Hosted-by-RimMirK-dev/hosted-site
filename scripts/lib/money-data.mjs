import { formatMoney, formatRange, toCents } from '../../src/js/money.js'

export function buildMoneyData(prices, currencies, rates, lang) {
	const config = {
		base: prices.baseCurrency,
		rates: rates.rates,
		currencies: currencies.list,
		lang,
		symbolsByLanguage: currencies.symbolsByLanguage,
	}

	const monthlyFromCents = toCents(prices.monthlyFrom)
	const monthlyToCents = toCents(prices.monthlyTo)
	const subdomainCents = toCents(prices.subdomainPrice)
	const rimtubDailyCents = toCents(prices.rimtubDaily)
	const rimtubExtraAccountDailyCents = toCents(prices.rimtubExtraAccountDaily)

	return {
		priceRange: formatRange(monthlyFromCents, monthlyToCents, prices.baseCurrency, config),
		priceFrom: formatMoney(monthlyFromCents, prices.baseCurrency, config),
		subdomainPrice: formatMoney(subdomainCents, prices.baseCurrency, config),
		rimtubDaily: formatMoney(rimtubDailyCents, prices.baseCurrency, config),
		rimtubExtraAccountDaily: formatMoney(rimtubExtraAccountDailyCents, prices.baseCurrency, config),
		approxPrices: (currencies.byLanguage[lang] || []).map((code) => ({
			code,
			text: formatRange(monthlyFromCents, monthlyToCents, code, config),
		})),
		monthlyFromCents,
		monthlyToCents,
		subdomainCents,
		rimtubDailyCents,
		rimtubExtraAccountDailyCents,
	}
}
