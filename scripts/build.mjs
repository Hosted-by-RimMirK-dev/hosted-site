import fs from 'node:fs'
import path from 'node:path'
import nunjucks from 'nunjucks'
import { loadConfigs, validateConfigs } from './lib/config.mjs'
import { copyDir, copyFile, emptyDir, writeText } from './lib/fs.mjs'
import { loadLocales } from './lib/locales.mjs'
import { buildMoneyData } from './lib/money-data.mjs'
import { createEnv } from './lib/render.mjs'
import {
	buildAlternates,
	buildJsonLd,
	buildRimtubJsonLd,
	buildRobots,
	buildSitemap,
} from './lib/seo.mjs'
import { createTextHelpers } from './lib/text.mjs'

const root = path.resolve(import.meta.dirname, '..')
const dist = path.join(root, 'dist')
const templates = path.join(root, 'src/templates')

const configs = loadConfigs(root)
const configErrors = validateConfigs(configs)
if (configErrors.length) {
	console.error('Ошибки конфигов:')
	for (const error of configErrors) console.error(`  - ${error}`)
	process.exit(1)
}

const { locales, errors, warnings } = loadLocales(root, configs.site)
if (errors.length) {
	console.error('Ошибки переводов:')
	for (const error of errors) console.error(`  - ${error}`)
	process.exit(1)
}
for (const warning of warnings) console.warn(`Предупреждение: ${warning}`)

emptyDir(dist)

const env = createEnv(templates)
const lastmod = new Date().toISOString().slice(0, 10)
const pages = []
const neededCurrencies = [...new Set(Object.values(configs.currencies.byLanguage).flat())]

const rimtubPath = (language) => `${language.path}rimtub/`

const pageDefinitions = [
	{
		key: 'home',
		template: 'pages/index.njk',
		getPath: (language) => language.path,
		getMeta: (locale) => locale.meta,
		getJsonLd: buildJsonLd,
		priority: (language) =>
			language.code === configs.site.defaultLanguage
				? configs.site.sitemap.homePriority
				: configs.site.sitemap.defaultPriority,
	},
	{
		key: 'rimtub',
		template: 'pages/rimtub.njk',
		getPath: rimtubPath,
		getMeta: (locale) => locale.rimtub.meta,
		getJsonLd: buildRimtubJsonLd,
		priority: () => configs.site.sitemap.rimtubPriority,
	},
]

for (const language of configs.site.languages) {
	const code = language.code
	const locale = locales[code]
	const money = buildMoneyData(configs.prices, configs.currencies, configs.rates, code)
	const helpers = createTextHelpers(configs.site, money)

	env.addGlobal('rich', (text) => new nunjucks.runtime.SafeString(helpers.rich(text)))
	env.addGlobal('plain', (text) => helpers.plain(text))

	const priceData = JSON.stringify({
		base: configs.prices.baseCurrency,
		apiUrl: configs.currencies.ratesApi,
		refreshHours: configs.currencies.refreshHours,
		needed: neededCurrencies,
		prices: {
			monthlyFromCents: money.monthlyFromCents,
			monthlyToCents: money.monthlyToCents,
			rimtubDailyCents: money.rimtubDailyCents,
			rimtubExtraAccountDailyCents: money.rimtubExtraAccountDailyCents,
		},
		currencies: configs.currencies.list,
		rates: configs.rates.rates,
		lang: code,
		symbolsByLanguage: configs.currencies.symbolsByLanguage,
	}).replace(/</g, '\\u003c')

	for (const definition of pageDefinitions) {
		const pagePath = definition.getPath(language)
		const canonical = configs.site.domain + pagePath
		const jsonLd = definition.getJsonLd({
			site: configs.site,
			locale,
			lang: code,
			canonical,
			prices: configs.prices,
			plain: helpers.plain,
		})
		const languagePaths = Object.fromEntries(
			configs.site.languages.map((item) => [item.code, definition.getPath(item)])
		)

		const html = env.render(definition.template, {
			site: configs.site,
			locale,
			lang: code,
			currentLanguage: language,
			pageKey: definition.key,
			homePath: language.path,
			rimtubPath: rimtubPath(language),
			languagePaths,
			languageMap: JSON.stringify(languagePaths),
			canonical,
			alternates: buildAlternates(configs.site, definition.getPath),
			ogLocales: configs.site.languages,
			widgets: configs.widgets,
			partners: configs.partners.partners,
			meta: definition.getMeta(locale),
			money,
			approxPrices: money.approxPrices,
			jsonLd,
			priceData,
		})

		const relative = pagePath === '/' ? 'index.html' : path.join(pagePath.slice(1), 'index.html')
		writeText(path.join(dist, relative), html)
		pages.push({ language, key: definition.key, relative, money })
	}
}

writeText(path.join(dist, '404.html'), env.render('pages/404.njk', { site: configs.site }))
writeText(path.join(dist, 'sitemap.xml'), buildSitemap(configs.site, lastmod, pageDefinitions))
writeText(path.join(dist, 'robots.txt'), buildRobots(configs.site))

copyDir(path.join(root, 'src/img'), path.join(dist, 'img'))
copyDir(path.join(root, 'src/icons'), path.join(dist, 'icons'))
copyDir(path.join(root, 'src/js'), path.join(dist, 'js'))

for (const file of [
	'favicon.ico',
	'favicon.svg',
	'apple-touch-icon.png',
	'browserconfig.xml',
	'site.webmanifest',
]) {
	copyFile(path.join(root, 'src', file), path.join(dist, file))
}

const cssFiles = [
	'variables.css',
	'base.css',
	'layout.css',
	'components.css',
	'widgets.css',
	'motion.css',
	'responsive.css',
]
const css = cssFiles
	.map((file) => `/* ${file} */\n${fs.readFileSync(path.join(root, 'src/css', file), 'utf8')}`)
	.join('\n\n')
writeText(
	path.join(dist, 'css/main.css'),
	`/* Сгенерировано из src/css. Не редактируйте этот файл вручную. */\n\n${css}`
)

console.log('Сборка готова: dist/')
for (const page of pages) {
	const price = page.key === 'home' ? page.money.priceRange : page.money.rimtubDaily
	console.log(`  ${page.language.code.padEnd(3)} ${page.relative.padEnd(22)} ${price}`)
}
console.log(`  sitemap.xml, robots.txt, 404.html, css/main.css, js/, img/, icons/`)
