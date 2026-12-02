export function buildAlternates(site) {
	return [
		...site.languages.map((language) => ({
			hreflang: language.code,
			href: site.domain + language.path,
		})),
		{ hreflang: 'x-default', href: site.domain + '/' },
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
			provider: {
				'@type': 'Person',
				name: site.author,
				url: site.links.site,
				sameAs: [site.links.telegram, site.links.github],
			},
			areaServed: 'Worldwide',
			offers: {
				'@type': 'AggregateOffer',
				priceCurrency: prices.baseCurrency,
				lowPrice: Number(prices.monthlyFrom).toFixed(2),
				highPrice: Number(prices.monthlyTo).toFixed(2),
				description: plain(locale.jsonLd.offerDescription),
			},
		},
		{
			'@context': 'https://schema.org',
			'@type': 'FAQPage',
			inLanguage: lang,
			mainEntity: locale.faq.items.map((item) => ({
				'@type': 'Question',
				name: plain(item.question),
				acceptedAnswer: {
					'@type': 'Answer',
					text: plain(item.answer),
				},
			})),
		},
	]
}

export function buildSitemap(site, lastmod) {
	const lines = ['<?xml version="1.0" encoding="UTF-8"?>']
	lines.push(
		'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">'
	)

	for (const language of site.languages) {
		const loc = site.domain + language.path
		const priority =
			language.code === site.defaultLanguage
				? site.sitemap.homePriority
				: site.sitemap.defaultPriority

		lines.push('  <url>')
		lines.push(`    <loc>${loc}</loc>`)
		lines.push(`    <lastmod>${lastmod}</lastmod>`)
		lines.push(`    <changefreq>${site.sitemap.changefreq}</changefreq>`)
		lines.push(`    <priority>${priority}</priority>`)
		for (const alternate of buildAlternates(site)) {
			lines.push(
				`    <xhtml:link rel="alternate" hreflang="${alternate.hreflang}" href="${alternate.href}"/>`
			)
		}
		lines.push('  </url>')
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
