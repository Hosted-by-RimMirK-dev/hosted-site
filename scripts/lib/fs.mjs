import fs from 'node:fs'
import path from 'node:path'

export function readJson(file) {
	return JSON.parse(fs.readFileSync(file, 'utf8'))
}

export function writeText(file, text) {
	fs.mkdirSync(path.dirname(file), { recursive: true })
	fs.writeFileSync(file, text)
}

export function writeJson(file, data) {
	writeText(file, JSON.stringify(data, null, '\t') + '\n')
}

export function emptyDir(dir) {
	fs.rmSync(dir, { recursive: true, force: true })
	fs.mkdirSync(dir, { recursive: true })
}

export function copyDir(source, destination) {
	fs.cpSync(source, destination, { recursive: true })
}

export function copyFile(source, destination) {
	fs.mkdirSync(path.dirname(destination), { recursive: true })
	fs.copyFileSync(source, destination)
}
