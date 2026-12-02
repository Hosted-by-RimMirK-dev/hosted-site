import path from 'node:path'
import { readJson } from './fs.mjs'

const isObject = (value) => value && typeof value === 'object' && !Array.isArray(value)

function merge(base, override) {
	if (Array.isArray(base) || Array.isArray(override)) {
		return override === undefined ? base : override
	}
	if (isObject(base) && isObject(override)) {
		const result = { ...base }
		for (const [key, value] of Object.entries(override)) {
			result[key] = key in base ? merge(base[key], value) : value
		}
		return result
	}
	return override === undefined ? base : override
}

function collectKeys(value, prefix, output) {
	if (Array.isArray(value)) {
		output.push(prefix)
		return
	}
	if (isObject(value)) {
		for (const [key, child] of Object.entries(value)) {
			collectKeys(child, prefix ? `${prefix}.${key}` : key, output)
		}
		return
	}
	output.push(prefix)
}

function collectStrings(value, prefix, output) {
	if (typeof value === 'string') {
		output.push([prefix, value])
		return
	}
	if (Array.isArray(value)) {
		value.forEach((child, index) => collectStrings(child, `${prefix}[${index}]`, output))
		return
	}
	if (isObject(value)) {
		for (const [key, child] of Object.entries(value)) {
			collectStrings(child, prefix ? `${prefix}.${key}` : key, output)
		}
	}
}

function collectArrays(value, prefix, output) {
	if (Array.isArray(value)) {
		output.push([prefix, value])
		return
	}
	if (isObject(value)) {
		for (const [key, child] of Object.entries(value)) {
			collectArrays(child, prefix ? `${prefix}.${key}` : key, output)
		}
	}
}

function placeholders(text) {
	return [...text.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]).sort()
}

function sameList(left, right) {
	return left.length === right.length && left.every((value, index) => value === right[index])
}

export function loadLocales(root, site) {
	const fallbackCode = site.defaultLanguage
	const fallback = readJson(path.join(root, 'src/locales', `${fallbackCode}.json`))
	const locales = {}
	const errors = []
	const warnings = []

	const fallbackKeys = []
	collectKeys(fallback, '', fallbackKeys)

	const fallbackStrings = []
	collectStrings(fallback, '', fallbackStrings)

	const fallbackArrays = []
	collectArrays(fallback, '', fallbackArrays)

	for (const language of site.languages) {
		const code = language.code
		const file = path.join(root, 'src/locales', `${code}.json`)
		let source
		try {
			source = readJson(file)
		} catch (error) {
			errors.push(`locales/${code}.json: не удалось прочитать (${error.message})`)
			continue
		}

		const merged = merge(fallback, source)
		locales[code] = merged

		const keys = []
		collectKeys(source, '', keys)
		const missing = fallbackKeys.filter((key) => !keys.includes(key))
		const extra = keys.filter((key) => !fallbackKeys.includes(key))

		if (missing.length) {
			warnings.push(
				`locales/${code}.json: нет ключей (${missing.length}), подставлен ${fallbackCode}`
			)
		}
		if (extra.length) {
			errors.push(`locales/${code}.json: лишние ключи: ${extra.join(', ')}`)
		}

		const strings = []
		collectStrings(source, '', strings)
		const byPath = new Map(strings)
		for (const [key, fallbackText] of fallbackStrings) {
			const text = byPath.get(key)
			if (text === undefined) continue
			const expected = placeholders(fallbackText)
			const actual = placeholders(text)
			if (!sameList(expected, actual)) {
				errors.push(
					`locales/${code}.json: ${key} — плейсхолдеры [${actual.join(', ')}] не совпадают с ${fallbackCode} [${expected.join(', ')}]`
				)
			}
		}

		const arrays = []
		collectArrays(source, '', arrays)
		const arraysByPath = new Map(arrays)
		for (const [key, fallbackArray] of fallbackArrays) {
			const array = arraysByPath.get(key)
			if (array === undefined) continue
			if (array.length !== fallbackArray.length) {
				errors.push(
					`locales/${code}.json: ${key} — ${array.length} элементов, а в ${fallbackCode} ${fallbackArray.length}`
				)
				continue
			}
			const expectedIds = fallbackArray.map((item) => item && item.id)
			const actualIds = array.map((item) => item && item.id)
			if (!sameList(expectedIds, actualIds)) {
				errors.push(`locales/${code}.json: ${key} — ID элементов не совпадают с ${fallbackCode}`)
			}
		}

		for (const [key, text] of strings) {
			if (!text.trim()) errors.push(`locales/${code}.json: ${key} пустой`)
		}
	}

	for (const code of Object.keys(locales)) {
		for (const partner of readJson(path.join(root, 'src/config/partners.json')).partners) {
			if (!locales[code].footer.partners?.[partner.labelKey]) {
				errors.push(`locales/${code}.json: нет footer.partners.${partner.labelKey}`)
			}
		}
	}

	return { locales, errors, warnings }
}
