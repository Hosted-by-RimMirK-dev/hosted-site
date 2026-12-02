function provider(site) {
	return {
		'@type': 'Person',
		name: site.author,
		url: site.links.site,
		sameAs: [site.links.telegram, site.links.github],
	}
}

function faqPage(localeItems, lang, plain) {
	return {
		'@context': 'https://schema.org',
		'@type': 'FAQPage',
		inLanguage: lang,
		mainEntity: localeItems.map((item) => ({
			'@type': 'Question',
			name: plain(item.question),
			acceptedAnswer: {
				'@type': 'Answer',
				text: plain(item.answer),
			},
		})),
	}
}

export function buildAlternates(site, getPath = (language) => language.path) {
	const defaultLanguage =
		site.languages.find((language) => language.code === site.defaultLanguage) || site.languages[0]

	return [
		...site.languages.map((language) => ({
			hreflang: language.code,
			href: site.domain + getPath(language),
		})),
		{ hreflang: 'x-default', href: site.domain + getPath(defaultLanguage) },
	]
}

export function buildJsonLd({ site, locale, lang, canonical, prices, plain }) {
	return [
		{
			'@context': 'https://schema.org',
			'@type': 'WebSite',
			name: site.name,
			url: site.domain + '/',
			inLanguage: lang,
		},
		{
			'@context': 'https://schema.org',
			'@type': 'Service',
			name: plain(locale.jsonLd.serviceName),
			serviceType: 'Web hosting',
			url: canonical,
			inLanguage: lang,
			description: plain(locale.jsonLd.serviceDescription),
			image: site.domain + site.ogImage,
			provider: provider(site),
			areaServed: 'Worldwide',
			offers: {
				'@type': 'AggregateOffer',
				priceCurrency: prices.baseCurrency,
				lowPrice: Number(prices.monthlyFrom).toFixed(2),
				highPrice: Number(prices.monthlyTo).toFixed(2),
				description: plain(locale.jsonLd.offerDescription),
			},
		},
		faqPage(locale.faq.items, lang, plain),
	]
}

export function buildRimtubJsonLd({ site, locale, lang, canonical, prices, plain }) {
	const rimtub = locale.rimtub

	return [
		{
			'@context': 'https://schema.org',
			'@type': 'WebSite',
			name: site.name,
			url: site.domain + '/',
			inLanguage: lang,
		},
		{
			'@context': 'https://schema.org',
			'@type': 'Service',
			name: plain(rimtub.jsonLd.serviceName),
			serviceType: 'RimTUB hosting',
			url: canonical,
			inLanguage: lang,
			description: plain(rimtub.jsonLd.serviceDescription),
			image: site.domain + site.ogImage,
			provider: provider(site),
			areaServed: 'Worldwide',
			offers: {
				'@type': 'Offer',
				priceCurrency: prices.baseCurrency,
				price: Number(prices.rimtubDaily).toFixed(2),
				description: plain(rimtub.jsonLd.offerDescription),
			},
		},
		faqPage(rimtub.faq.items, lang, plain),
	]
}

export function buildSitemap(site, lastmod, pages) {
	const lines = ['<?xml version="1.0" encoding="UTF-8"?>']
	lines.push(
		'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">'
	)

	for (const page of pages) {
		for (const language of site.languages) {
			const loc = site.domain + page.getPath(language)
			const priority = typeof page.priority === 'function' ? page.priority(language) : page.priority

			lines.push('  <url>')
			lines.push(`    <loc>${loc}</loc>`)
			lines.push(`    <lastmod>${lastmod}</lastmod>`)
			lines.push(`    <changefreq>${site.sitemap.changefreq}</changefreq>`)
			lines.push(`    <priority>${priority}</priority>`)
			for (const alternate of buildAlternates(site, page.getPath)) {
				lines.push(
					`    <xhtml:link rel="alternate" hreflang="${alternate.hreflang}" href="${alternate.href}"/>`
				)
			}
			lines.push('  </url>')
		}
	}

	lines.push('</urlset>')
	return lines.join('\n') + '\n'
}

export function buildRobots(site) {
	return [
		'User-agent: *',
		'Allow: /',
		'Disallow: /404.html',
		'',
		`Sitemap: ${site.domain}/sitemap.xml`,
		'',
	].join('\n')
}
