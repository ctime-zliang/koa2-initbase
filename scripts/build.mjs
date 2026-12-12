/**
 * 构建入口: node scripts/build.mjs --mode <mode> [--gen-only] [其余参数原样传给 tsc]
 * 		1. 按 --mode 生成 src/envs/index.ts, 指向 src/envs/server.<mode>.ts
 * 		2. 复制 EJS 模板 / 静态资源到 dist (带 --watch 时持续同步)
 * 		3. 调用 tsc 编译
 * 		--gen-only: 只执行第 1 步, 供 nodemon + tsx 直接运行源码使用
 */
import { spawn } from 'node:child_process'
import cpx from 'cpx2'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ENVS_DIR = path.join(ROOT, 'src', 'envs')
const ENTRY_FILE = path.join(ENVS_DIR, 'index.ts')
const MODES = ['development', 'production', 'stage', 'test']
const ALIASES = { dev: 'development', prod: 'production' }
/**
 * 需要原样复制到 dist 的目录 (相对项目根目录)
 */
const ASSETS = [{ from: 'src/app/view', to: 'dist/app/view' }]

function parseArgs(argv) {
	let mode = ''
	let genOnly = false
	const rest = []
	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i]
		if (arg === '--mode') {
			mode = argv[++i] ?? ''
		} else if (arg.startsWith('--mode=')) {
			mode = arg.slice('--mode='.length)
		} else if (arg === '--gen-only') {
			genOnly = true
		} else {
			rest.push(arg)
		}
	}
	return { mode: mode.trim().toLowerCase(), genOnly, rest }
}

function resolveMode(raw) {
	const mode = ALIASES[raw] ?? raw
	if (!MODES.includes(mode)) {
		console.error(`[scripts/build] invalid --mode "${raw}" (valid: ${MODES.join(' / ')})`)
		process.exit(1)
	}
	if (!fs.existsSync(path.join(ENVS_DIR, `server.${mode}.ts`))) {
		console.error(`[scripts/build] missing src/envs/server.${mode}.ts`)
		process.exit(1)
	}
	return mode
}

function writeEntry(mode) {
	const content = [`// 此文件由 scripts/build.mjs 根据 --mode 生成, 请勿手动修改`, `export { default } from './server.${mode}'`, ''].join('\n')
	// 内容不变时不写入, 避免触发 nodemon / tsc --watch 重启
	if (fs.existsSync(ENTRY_FILE) && fs.readFileSync(ENTRY_FILE, 'utf-8') === content) {
		return
	}
	fs.writeFileSync(ENTRY_FILE, content, 'utf-8')
	console.log(`[scripts/build] env mode: ${mode}`)
}

const { mode: rawMode, genOnly, rest } = parseArgs(process.argv.slice(2))
const mode = resolveMode(rawMode)
writeEntry(mode)

/**
 * 复制 tsc 不处理的非 TS 资源 (EJS 模板 / 静态文件) 到 dist
 * 		- clean: 删除 dist 中源目录已不存在的文件
 * 		- --watch 时持续同步新增 / 修改 / 删除
 */
function copyAssets(watch) {
	for (const { from, to } of ASSETS) {
		// cpx 的 glob 需使用 / 分隔, 相对于 ROOT (已 chdir)
		const source = `${from}/**/*`
		const dest = path.join(ROOT, to)
		cpx.copySync(source, dest, { clean: true })
		console.log(`[scripts/build] copied ${from} -> ${to}`)
		if (watch) {
			cpx.watch(source, dest, { initialCopy: false })
				.on('copy', e => console.log(`[scripts/build] copy ${toPosix(path.relative(ROOT, e.dstPath))}`))
				.on('remove', e => console.log(`[scripts/build] remove ${toPosix(path.relative(ROOT, e.path))}`))
				.on('watch-error', err => console.error(`[scripts/build] watch error: ${err?.message ?? err}`))
		}
	}
}

function toPosix(p) {
	return p.split(path.sep).join('/')
}

if (!genOnly) {
	process.chdir(ROOT)
	copyAssets(rest.includes('--watch') || rest.includes('-w'))
	const tscBin = createRequire(import.meta.url).resolve('typescript/bin/tsc')
	const child = spawn(process.execPath, [tscBin, ...rest], { cwd: ROOT, stdio: 'inherit' })
	child.on('exit', code => {
		process.exit(code ?? 1)
	})
}
