function getAPITest() {
	window
		.fetch('api/home/getAPITest', {
			method: 'GET',
			headers: {
				'Content-Type': 'application/json',
				Accept: 'application/json',
			},
		})
		.then(res => {
			uConsole(res)
			res.json().then(result => {
				uConsole(result)
			})
		})
}

function postAPITest() {
	window
		.fetch('api/home/postAPITest', {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Accept: 'application/json',
			},
			body: JSON.stringify({
				tag: 'sk-1994',
			}),
		})
		.then(res => {
			uConsole(res)
			res.json().then(result => {
				uConsole(result)
			})
		})
}

function baiduTranslation() {
	window
		.fetch('api/translation/baiduTranslation', {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Accept: 'application/json',
			},
			body: JSON.stringify({
				sourceLang: 'ja-JP',
				items: [
					{
						id: 0,
						format: 'text',
						target: 'zh-CN',
						text: 'ロングスカート',
					},
					{
						id: 1,
						format: 'text',
						target: 'zh-CN',
						text: '制服',
					},
				],
			}),
		})
		.then(res => {
			uConsole(res)
			res.json().then(result => {
				uConsole(result)
			})
		})
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- manual debug helper, call is commented out below
function deepseekTest() {
	window
		.fetch('api/openai/deepseek', {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Accept: 'application/json',
			},
			body: JSON.stringify({
				tag: 'sk-1994',
			}),
		})
		.then(res => {
			uConsole(res)
			res.json().then(result => {
				uConsole(result)
			})
		})
}

document.addEventListener(`DOMContentLoaded`, function () {
	getAPITest()
	postAPITest()
	baiduTranslation()
	// deepseekTest()
})
