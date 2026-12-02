import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const dist = path.join(root, 'dist')
const port = Number(process.env.PORT || 3000)

const types = {
	'.html': 'text/html; charset=utf-8',
	'.css': 'text/css; charset=utf-8',
	'.js': 'text/javascript; charset=utf-8',
	'.json': 'application/json; charset=utf-8',
	'.xml': 'application/xml; charset=utf-8',
	'.txt': 'text/plain; charset=utf-8',
	'.svg': 'image/svg+xml',
	'.png': 'image/png',
	'.ico': 'image/x-icon',
	'.webmanifest': 'application/manifest+json',
}

function build() {
	try {
		execFileSync(process.execPath, [path.join(root, 'scripts/build.mjs')], {
			stdio: 'inherit',
			cwd: root,
		})
	} catch {
		console.error('Сборка не удалась, смотрите ошибку выше.')
	}
}

function serve(request, response) {
	let pathname
	try {
		pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname)
	} catch {
		response.writeHead(400)
		response.end('Bad request')
		return
	}

	if (pathname.endsWith('/')) pathname += 'index.html'
	const file = path.join(dist, pathname)

	if (!file.startsWith(dist)) {
		response.writeHead(403)
		response.end('Forbidden')
		return
	}

	fs.readFile(file, (error, data) => {
		if (error) {
			fs.readFile(path.join(dist, '404.html'), (notFoundError, notFound) => {
				response.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' })
				response.end(notFoundError ? 'Not found' : notFound)
			})
			return
		}

		response.writeHead(200, {
			'Content-Type': types[path.extname(file)] || 'application/octet-stream',
		})
		response.end(data)
	})
}

build()

http.createServer(serve).listen(port, () => {
	console.log(`\nЛокальный сайт: http://localhost:${port}/`)
	console.log('Слежу за src/. Ctrl+C — остановить.\n')
})

let timer
fs.watch(path.join(root, 'src'), { recursive: true }, () => {
	clearTimeout(timer)
	timer = setTimeout(build, 200)
})
