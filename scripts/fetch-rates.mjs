// Обновляет src/config/rates.json свежими курсами.
// Запуск: npm run rates
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const prices = JSON.parse(fs.readFileSync(path.join(root, 'src/config/prices.json'), 'utf8'))
const currencies = JSON.parse(
	fs.readFileSync(path.join(root, 'src/config/currencies.json'), 'utf8')
)

const baseCurrency = prices.baseCurrency
const neededCurrencies = [
	...new Set([baseCurrency, ...Object.values(currencies.byLanguage).flat()]),
]
const ratesUrl = currencies.ratesApi.replace('{base}', baseCurrency)

console.log(`Запрашиваю курсы: ${ratesUrl}`)

let response
try {
	response = await fetch(ratesUrl, { signal: AbortSignal.timeout(20_000) })
} catch (error) {
	console.error(`Не удалось запросить курсы: ${error.message}`)
	console.error('Старый src/config/rates.json не изменён.')
	process.exit(1)
}

if (!response.ok) {
	console.error(`API вернул HTTP ${response.status}. Старый rates.json не изменён.`)
	process.exit(1)
}

const responseData = await response.json()
if (responseData.result !== 'success' || !responseData.rates) {
	console.error('API вернул неожиданный ответ. Старый rates.json не изменён.')
	process.exit(1)
}

const rates = {}
const missing = []
for (const code of neededCurrencies) {
	const rate = responseData.rates[code]
	if (!rate || !Number.isFinite(rate)) {
		missing.push(code)
		continue
	}
	rates[code] = rate
}

if (missing.length) {
	console.error(`В ответе API нет курсов: ${missing.join(', ')}. Старый rates.json не изменён.`)
	process.exit(1)
}

const output = {
	base: baseCurrency,
	updatedAt: new Date().toISOString(),
	rates,
}

const ratesFile = path.join(root, 'src/config/rates.json')
fs.writeFileSync(ratesFile, JSON.stringify(output, null, '\t') + '\n')

console.log(`Обновлено: ${path.relative(root, ratesFile)}`)
for (const code of neededCurrencies) {
	console.log(`  ${code}: ${rates[code]}`)
}
