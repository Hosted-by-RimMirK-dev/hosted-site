import nunjucks from 'nunjucks'

export function createEnv(templatesDirectory) {
	const env = new nunjucks.Environment(
		new nunjucks.FileSystemLoader(templatesDirectory, { noCache: true }),
		{ autoescape: true }
	)

	env.addFilter('jsonLd', (value) => JSON.stringify(value).replace(/</g, '\\u003c'))

	return env
}
