const HTML_ESCAPES = {
	'&': '&amp;',
	'<': '&lt;',
	'>': '&gt;',
	'"': '&quot;',
	"'": '&#39;',
}

export function escapeHtml(value) {
	return String(value).replace(/[&<>"']/g, (character) => HTML_ESCAPES[character])
}

function anchor(url, label, linkRel = 'noopener noreferrer') {
	return `<a href="${escapeHtml(url)}" rel="${linkRel}" target="_blank">${escapeHtml(label)}</a>`
}

// Готовит функции rich и plain.
export function createTextHelpers(site, money) {
	const telegramName = `@${new URL(site.links.telegram).pathname.replace(/^\//, '')}`
	const githubName = new URL(site.links.github).pathname.replace(/^\//, '')

	const linkText = {
		telegram: telegramName,
		panel: new URL(site.links.panel).hostname,
		site: new URL(site.links.site).hostname,
		github: `GitHub: ${githubName}`,
	}

	const links = {
		telegram: anchor(site.links.telegram, linkText.telegram),
		panel: anchor(site.links.panel, linkText.panel, 'noopener'),
		site: anchor(site.links.site, linkText.site, 'noopener'),
		github: anchor(site.links.github, linkText.github, 'noopener'),
	}

	const htmlValues = { ...links, ...money }
	const plainValues = { ...linkText, ...money }

	return {
		rich(text) {
			let html = escapeHtml(text)
			html = html.replace(/\{\{(\w+)\}\}/g, (match, key) => htmlValues[key] ?? match)
			html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
			return html
		},
		plain(text) {
			let output = String(text).replace(/\{\{(\w+)\}\}/g, (match, key) => plainValues[key] ?? match)
			output = output.replace(/\*\*([^*]+)\*\*/g, '$1')
			return output
		},
	}
}
