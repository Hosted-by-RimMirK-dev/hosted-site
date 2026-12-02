import path from 'node:path'
import { readJson } from './fs.mjs'

export function loadConfigs(root) {
	const directory = path.join(root, 'src/config')
	return {
		site: readJson(path.join(directory, 'site.json')),
		prices: readJson(path.join(directory, 'prices.json')),
		currencies: readJson(path.join(directory, 'currencies.json')),
		rates: readJson(path.join(directory, 'rates.json')),
		partners: readJson(path.join(directory, 'partners.json')),
		widgets: readJson(path.join(directory, 'widgets.json')),
	}
}

export function validateConfigs(configs) {
	const errors = []
	const { site, prices, currencies, rates, partners, widgets } = configs

	if (!site.domain || !/^https?:\/\//.test(site.domain)) {
		errors.push('site.json: domain должен начинаться с http:// или https://')
	}

	const languageCodes = new Set()
	for (const language of site.languages) {
		if (!language.code || !language.label || !language.path || !language.ogLocale) {
			errors.push('site.json: у каждого языка должны быть code, label, path и ogLocale')
			continue
		}
		if (languageCodes.has(language.code))
			errors.push(`site.json: язык ${language.code} повторяется`)
		languageCodes.add(language.code)
		if (!language.path.startsWith('/') || !language.path.endsWith('/')) {
			errors.push(`site.json: путь языка ${language.code} должен начинаться и заканчиваться на /`)
		}
	}

	if (!languageCodes.has(site.defaultLanguage)) {
		errors.push('site.json: defaultLanguage отсутствует в списке languages')
	}

	if (!currencies.list[prices.baseCurrency]) {
		errors.push(`currencies.json: базовая валюта ${prices.baseCurrency} не описана в list`)
	}

	for (const [lang, list] of Object.entries(currencies.byLanguage)) {
		if (!languageCodes.has(lang))
			errors.push(`currencies.json: byLanguage.${lang} — такого языка нет в site.json`)
		for (const code of list) {
			if (!currencies.list[code]) {
				errors.push(`currencies.json: валюта ${code} для языка ${lang} не описана в list`)
			}
		}
	}

	if (rates.base !== prices.baseCurrency) {
		errors.push(
			`rates.json: base (${rates.base}) не совпадает с prices.baseCurrency (${prices.baseCurrency})`
		)
	}

	for (const code of [prices.baseCurrency, ...Object.values(currencies.byLanguage).flat()]) {
		if (!rates.rates[code] || !Number.isFinite(rates.rates[code])) {
			errors.push(`rates.json: нет курса для ${code}. Запустите npm run rates`)
		}
	}

	for (const key of [
		'monthlyFrom',
		'monthlyTo',
		'subdomainPrice',
		'rimtubDaily',
		'rimtubExtraAccountDaily',
	]) {
		if (!Number.isFinite(prices[key]) || prices[key] < 0) {
			errors.push(`prices.json: ${key} должен быть неотрицательным числом`)
		}
	}

	if (prices.monthlyFrom > prices.monthlyTo) {
		errors.push('prices.json: monthlyFrom больше monthlyTo')
	}

	if (!site.sitemap.rimtubPriority) {
		errors.push('site.json: sitemap.rimtubPriority не заполнен')
	}

	for (const partner of partners.partners) {
		if (!partner.labelKey || !partner.name || !partner.url) {
			errors.push('partners.json: у партнёра должны быть labelKey, name и url')
		}
	}

	if (widgets.trustpilot.enabled) {
		for (const key of [
			'templateId',
			'businessUnitId',
			'locale',
			'theme',
			'height',
			'width',
			'script',
		]) {
			if (!widgets.trustpilot[key]) errors.push(`widgets.json: trustpilot.${key} не заполнен`)
		}
	}

	if (site.developer.enabled && (!site.developer.name || !site.developer.url)) {
		errors.push('site.json: developer.enabled = true, но name или url пустые')
	}

	for (const key of [
		'telegram',
		'panel',
		'site',
		'github',
		'trustpilot',
		'rimtub',
		'repository',
		'license',
	]) {
		if (!site.links[key]) errors.push(`site.json: links.${key} не заполнен`)
	}

	return errors
}
