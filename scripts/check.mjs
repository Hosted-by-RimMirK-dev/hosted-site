import fs from 'node:fs'
import path from 'node:path'
import * as cheerio from 'cheerio'
import { loadConfigs, validateConfigs } from './lib/config.mjs'
import { loadLocales } from './lib/locales.mjs'
import { buildMoneyData } from './lib/money-data.mjs'

const root = path.resolve(import.meta.dirname, '..')
const dist = path.join(root, 'dist')
const configs = loadConfigs(root)
const errors = validateConfigs(configs)

const { locales, errors: localeErrors } = loadLocales(root, configs.site)
errors.push(...localeErrors)

const sectionIds = [
	'about',
	'summary',
	'features',
	'stack',
	'audience',
	'how-it-works',
	'pricing',
	'terms',
	'security',
	'me',
	'faq',
]

if (!fs.existsSync(path.join(dist, 'index.html'))) {
	errors.push('dist/index.html не найден. Запустите npm run build.')
} else {
	for (const language of configs.site.languages) {
		const code = language.code
		const locale = locales[code]
		const file =
			language.path === '/'
				? path.join(dist, 'index.html')
				: path.join(dist, language.path.slice(1), 'index.html')

		if (!fs.existsSync(file)) {
			errors.push(`${code}: нет файла ${path.relative(root, file)}`)
			continue
		}

		const html = fs.readFileSync(file, 'utf8')
		const $ = cheerio.load(html)
		const money = buildMoneyData(configs.prices, configs.currencies, configs.rates, code)
		const prefix = `${code}:`

		if (html.includes('{{')) errors.push(`${prefix} в HTML остались незаменённые {{...}}`)

		if ($('html').attr('lang') !== code) errors.push(`${prefix} неверный lang у <html>`)

		const title = $('title').text().trim()
		if (!title) errors.push(`${prefix} пустой <title>`)
		if (title.includes('{{')) errors.push(`${prefix} в <title> остались плейсхолдеры`)

		const description = $('meta[name="description"]').attr('content') || ''
		if (!description) errors.push(`${prefix} пустой description`)

		const h1 = $('h1')
		if (h1.length !== 1) errors.push(`${prefix} должен быть ровно один <h1>`)
		else if (h1.text().trim() !== locale.about.title) {
			errors.push(`${prefix} текст <h1> не совпадает с переводом`)
		}

		for (const id of sectionIds) {
			if (!$(`#${id}`).length) errors.push(`${prefix} нет секции #${id}`)
		}

		const canonical = $('link[rel="canonical"]').attr('href')
		if (canonical !== configs.site.domain + language.path) {
			errors.push(
				`${prefix} canonical ${canonical} не совпадает с ${configs.site.domain + language.path}`
			)
		}

		const alternates = $('link[rel="alternate"][hreflang]')
		if (alternates.length !== configs.site.languages.length + 1) {
			errors.push(
				`${prefix} hreflang-ссылок ${alternates.length}, ожидалось ${configs.site.languages.length + 1}`
			)
		}

		const jsonLd = $('script[type="application/ld+json"]')
			.map((_, node) => JSON.parse($(node).text()))
			.get()
		const types = jsonLd.map((item) => item['@type'])
		for (const type of ['WebSite', 'Service', 'FAQPage']) {
			if (!types.includes(type)) errors.push(`${prefix} нет JSON-LD ${type}`)
		}
		const faqLd = jsonLd.find((item) => item['@type'] === 'FAQPage')
		if (faqLd && faqLd.mainEntity.length !== locale.faq.items.length) {
			errors.push(
				`${prefix} в JSON-LD FAQ ${faqLd.mainEntity.length} вопросов, в переводе ${locale.faq.items.length}`
			)
		}

		if ($('[data-promo]').length) errors.push(`${prefix} в HTML осталась промо-разметка`)

		const robots = $('meta[name="robots"]').attr('content') || ''
		if (robots.includes('noindex')) errors.push(`${prefix} страница закрыта от индексации`)

		const price = $('.info-card__price').text().trim()
		if (price !== money.priceRange) {
			errors.push(`${prefix} цена "${price}" не совпадает с "${money.priceRange}"`)
		}

		const approx = $('[data-price-range]')
		const expectedApprox = (configs.currencies.byLanguage[code] || []).length
		if (approx.length !== expectedApprox) {
			errors.push(`${prefix} валют в блоке цен ${approx.length}, ожидалось ${expectedApprox}`)
		}

		if ($('footer a[href="' + configs.site.links.panel + '"]').length === 0) {
			errors.push(`${prefix} в футере нет ссылки на панель`)
		}

		if ($('#summary .summary-list__term').length !== locale.summary.items.length) {
			errors.push(`${prefix} пунктов summary не совпадает с переводом`)
		}
		if ($('#features .feature-item').length !== locale.features.items.length) {
			errors.push(`${prefix} карточек features не совпадает с переводом`)
		}
		if ($('#stack .check-list__item').length !== locale.stack.items.length) {
			errors.push(`${prefix} пунктов stack не совпадает с переводом`)
		}
		if (
			$('#audience .check-list:not(.check-list--negative) .check-list__item').length !==
			locale.audience.good.length
		) {
			errors.push(`${prefix} пунктов audience.good не совпадает с переводом`)
		}
		if (
			$('#audience .check-list--negative .check-list__item').length !== locale.audience.bad.length
		) {
			errors.push(`${prefix} пунктов audience.bad не совпадает с переводом`)
		}
		if ($('#how-it-works .steps-list__item').length !== locale.howItWorks.steps.length) {
			errors.push(`${prefix} шагов how-it-works не совпадает с переводом`)
		}
		if ($('#terms .terms__item').length !== locale.terms.items.length) {
			errors.push(`${prefix} пунктов terms не совпадает с переводом`)
		}
		if ($('#security .security__item').length !== locale.security.items.length) {
			errors.push(`${prefix} пунктов security не совпадает с переводом`)
		}
		if ($('#faq .faq-item').length !== locale.faq.items.length) {
			errors.push(`${prefix} вопросов FAQ не совпадает с переводом`)
		}
	}

	for (const language of configs.site.languages) {
		const code = language.code
		const locale = locales[code]
		const file = path.join(dist, language.path.slice(1), 'rimtub', 'index.html')
		const pagePath = `${language.path}rimtub/`

		if (!fs.existsSync(file)) {
			errors.push(`${code}: нет файла ${path.relative(root, file)}`)
			continue
		}

		const html = fs.readFileSync(file, 'utf8')
		const $ = cheerio.load(html)
		const money = buildMoneyData(configs.prices, configs.currencies, configs.rates, code)
		const prefix = `${code} rimtub:`

		if (html.includes('{{')) errors.push(`${prefix} в HTML остались незаменённые {{...}}`)
		if ($('html').attr('lang') !== code) errors.push(`${prefix} неверный lang у <html>`)

		const title = $('title').text().trim()
		if (!title) errors.push(`${prefix} пустой <title>`)
		if (!$('meta[name="description"]').attr('content')) errors.push(`${prefix} пустой description`)

		const h1 = $('h1')
		if (h1.length !== 1) errors.push(`${prefix} должен быть ровно один <h1>`)
		else if (h1.text().trim() !== locale.rimtub.hero.title) {
			errors.push(`${prefix} текст <h1> не совпадает с переводом`)
		}

		for (const id of [
			'rimtub-hero',
			'rimtub-features',
			'rimtub-how-it-works',
			'rimtub-pricing',
			'rimtub-security',
			'rimtub-terms',
			'rimtub-faq',
			'rimtub-cta',
		]) {
			if (!$(`#${id}`).length) errors.push(`${prefix} нет секции #${id}`)
		}

		const canonical = $('link[rel="canonical"]').attr('href')
		if (canonical !== configs.site.domain + pagePath) {
			errors.push(
				`${prefix} canonical ${canonical} не совпадает с ${configs.site.domain + pagePath}`
			)
		}

		const alternates = $('link[rel="alternate"][hreflang]')
		if (alternates.length !== configs.site.languages.length + 1) {
			errors.push(
				`${prefix} hreflang-ссылок ${alternates.length}, ожидалось ${configs.site.languages.length + 1}`
			)
		}

		const jsonLd = $('script[type="application/ld+json"]')
			.map((_, node) => JSON.parse($(node).text()))
			.get()
		const types = jsonLd.map((item) => item['@type'])
		for (const type of ['WebSite', 'Service', 'FAQPage']) {
			if (!types.includes(type)) errors.push(`${prefix} нет JSON-LD ${type}`)
		}
		const faqLd = jsonLd.find((item) => item['@type'] === 'FAQPage')
		if (faqLd && faqLd.mainEntity.length !== locale.rimtub.faq.items.length) {
			errors.push(
				`${prefix} в JSON-LD FAQ ${faqLd.mainEntity.length} вопросов, в переводе ${locale.rimtub.faq.items.length}`
			)
		}

		const robots = $('meta[name="robots"]').attr('content') || ''
		if (robots.includes('noindex')) errors.push(`${prefix} страница закрыта от индексации`)

		const price = $('#rimtub-pricing .info-card__price').text().trim()
		if (price !== money.rimtubDaily) {
			errors.push(`${prefix} цена "${price}" не совпадает с "${money.rimtubDaily}"`)
		}

		if ($(`a[href="${configs.site.links.rimtub}"]`).length === 0) {
			errors.push(`${prefix} нет ссылки на RimTUB Hosted`)
		}

		if ($('footer a[href="' + configs.site.links.panel + '"]').length === 0) {
			errors.push(`${prefix} в футере нет ссылки на панель`)
		}

		if ($('#rimtub-features .feature-item').length !== locale.rimtub.features.items.length) {
			errors.push(`${prefix} карточек features не совпадает с переводом`)
		}
		if (
			$('#rimtub-how-it-works .steps-list__item').length !== locale.rimtub.howItWorks.steps.length
		) {
			errors.push(`${prefix} шагов how-it-works не совпадает с переводом`)
		}
		if ($('#rimtub-pricing .check-list__item').length !== locale.rimtub.included.items.length) {
			errors.push(`${prefix} пунктов included не совпадает с переводом`)
		}
		if ($('#rimtub-security .security__item').length !== locale.rimtub.security.items.length) {
			errors.push(`${prefix} пунктов security не совпадает с переводом`)
		}
		if ($('#rimtub-faq .faq-item').length !== locale.rimtub.faq.items.length) {
			errors.push(`${prefix} вопросов FAQ не совпадает с переводом`)
		}
	}

	for (const file of [
		'css/main.css',
		'js/main.js',
		'js/money.js',
		'sitemap.xml',
		'robots.txt',
		'404.html',
	]) {
		if (!fs.existsSync(path.join(dist, file))) errors.push(`dist/${file} не найден`)
	}

	if (fs.existsSync(path.join(dist, 'sitemap.xml'))) {
		const sitemap = fs.readFileSync(path.join(dist, 'sitemap.xml'), 'utf8')
		for (const language of configs.site.languages) {
			for (const pagePath of [language.path, `${language.path}rimtub/`]) {
				const loc = configs.site.domain + pagePath
				if (!sitemap.includes(`<loc>${loc}</loc>`)) errors.push(`sitemap.xml: нет ${loc}`)
			}
		}
	}

	if (fs.existsSync(path.join(dist, 'robots.txt'))) {
		const robots = fs.readFileSync(path.join(dist, 'robots.txt'), 'utf8')
		if (!robots.includes(`Sitemap: ${configs.site.domain}/sitemap.xml`)) {
			errors.push('robots.txt: нет ссылки на sitemap')
		}
	}

	if (fs.existsSync(path.join(dist, '404.html'))) {
		const html = fs.readFileSync(path.join(dist, '404.html'), 'utf8')
		if (!html.includes('noindex')) errors.push('404.html: нет noindex')
	}
}

if (errors.length) {
	console.error(`Проверка не пройдена (${errors.length}):`)
	for (const error of errors) console.error(`  - ${error}`)
	process.exit(1)
}

console.log(`Проверка пройдена: ${configs.site.languages.length} языков, dist/ в порядке.`)
