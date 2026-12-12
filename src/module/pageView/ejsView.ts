import path from 'node:path'
import koa from 'koa'
import ejs from 'ejs'
import { viewStaticConfig } from '../../config/view-static.config'
import { EDocumentType } from '../../config/config'

/**
 * 把视图名解析为模板文件绝对路径
 * 		- 未带扩展名时补上 viewExt
 * 		- 解析结果必须位于 root 之内, 防止 '../' 越界读取任意文件
 */
function resolveViewFile(root: string, view: string, ext: string): string {
	const fileName: string = path.extname(view) ? view : `${view}.${ext}`
	const file: string = path.resolve(root, fileName)
	const relative: string = path.relative(root, file)
	if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
		throw new Error(`[ejsView] view "${view}" is outside of template root`)
	}
	return file
}

/**
 * 基于 ejs 的视图渲染
 * 在 ctx 上注入 render(view, params)
 */
export function ejsView(app: koa): void {
	const { templateRoot, layout, viewExt, cache } = viewStaticConfig
	const root: string = path.resolve(templateRoot)
	const layoutFile: string | null = layout ? resolveViewFile(root, layout, viewExt) : null
	app.context.render = async function (this: koa.Context, view: string, params: Record<string, any> = {}): Promise<void> {
		const data: Record<string, any> = { ...this.state, ...params }
		const viewHtml: string = await ejs.renderFile(resolveViewFile(root, view, viewExt), data, { cache, root })
		const htmlString: string = layoutFile ? await ejs.renderFile(layoutFile, { ...data, body: viewHtml }, { cache, root }) : viewHtml
		this.type = EDocumentType.HTML
		this.body = htmlString
	}
}
