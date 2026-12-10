import { defineConfig } from 'vitepress'
import taskLists from 'markdown-it-task-lists'

const repo = 'https://github.com/phoddie/node-red-mcu'

// "npm run review" builds a copy that any static web server can serve from its root
const review = !!process.env.DOCS_REVIEW
const base = review ? '/' : '/node-red-mcu/'

export default defineConfig({
	title: 'Node-RED MCU Edition',
	description: 'Run Node-RED flows on microcontrollers',
	lang: 'en-US',
	base,
	cleanUrls: !review,
	lastUpdated: true,
	head: [
		['link', { rel: 'icon', type: 'image/png', href: `${base}logo.png` }]
	],
	markdown: {
		config(md) {
			md.use(taskLists)
		}
	},
	themeConfig: {
		logo: '/logo.png',
		nav: [
			{ text: 'Getting Started', link: '/getting-started/', activeMatch: '^/getting-started/' },
			{ text: 'User Guide', link: '/guide/', activeMatch: '^/guide/' },
			{ text: 'Nodes', link: '/nodes/', activeMatch: '^/nodes/' },
			{ text: 'Hardware', link: '/hardware/', activeMatch: '^/hardware/' },
			{ text: 'Internals', link: '/internals/', activeMatch: '^/internals/' }
		],
		sidebar: {
			'/getting-started/': [
				{
					text: 'Getting Started',
					items: [
						{ text: 'Overview', link: '/getting-started/' },
						{ text: 'Install', link: '/getting-started/install' },
						{ text: 'First Flow', link: '/getting-started/first-flow' },
						{ text: 'Run on a Device', link: '/getting-started/device' }
					]
				}
			],
			'/guide/': [
				{
					text: 'User Guide',
					items: [
						{ text: 'Overview', link: '/guide/' },
						{ text: 'Using Node-RED', link: '/guide/node-red' },
						{ text: 'Using the Moddable SDK', link: '/guide/moddable-sdk' }
					]
				},
				{
					text: 'Building',
					items: [
						{ text: 'MCU Plugin', link: '/guide/plugin' },
						{ text: 'Command Line', link: '/guide/mcconfig' },
						{ text: 'Memory', link: '/guide/memory' },
						{ text: 'Mods', link: '/guide/mods' },
						{ text: 'OTA Updates', link: '/guide/ota' }
					]
				},
				{
					text: 'Flows',
					items: [
						{ text: 'Function Node', link: '/guide/function' },
						{ text: 'Context', link: '/guide/context' },
						{ text: 'Environment Variables', link: '/guide/environment' },
						{ text: 'Credentials', link: '/guide/credentials' },
						{ text: 'Network', link: '/guide/network' },
						{ text: 'Dashboard', link: '/guide/dashboard' },
						{ text: 'Differences from Node-RED', link: '/guide/differences' }
					]
				}
			],
			'/nodes/': [
				{
					text: 'Nodes',
					items: [
						{ text: 'Overview', link: '/nodes/' }
					]
				},
				{
					text: 'Node-RED Nodes',
					items: [
						{ text: 'Common', link: '/nodes/common' },
						{ text: 'Function', link: '/nodes/function' },
						{ text: 'Network', link: '/nodes/network' },
						{ text: 'Sequence', link: '/nodes/sequence' },
						{ text: 'Parser', link: '/nodes/parser' },
						{ text: 'Storage', link: '/nodes/storage' },
						{ text: 'Dashboard', link: '/nodes/dashboard' },
						{ text: 'Library', link: '/nodes/library' }
					]
				},
				{
					text: 'MCU Nodes',
					items: [
						{ text: 'I/O', link: '/nodes/io' },
						{ text: 'Serial', link: '/nodes/serial' },
						{ text: 'Bluetooth LE', link: '/nodes/ble' },
						{ text: 'Sensors', link: '/nodes/sensors' },
						{ text: 'Clock', link: '/nodes/clock' },
						{ text: 'NeoPixels', link: '/nodes/neopixels' },
						{ text: 'Audio', link: '/nodes/audio' },
						{ text: 'OTA Update', link: '/nodes/ota-update' },
						{ text: 'Third-Party', link: '/nodes/third-party' }
					]
				}
			],
			'/hardware/': [
				{
					text: 'Hardware',
					items: [
						{ text: 'Microcontrollers', link: '/hardware/' },
						{ text: 'Boards', link: '/hardware/boards' },
						{ text: 'Sensors', link: '/hardware/sensors' },
						{ text: 'Clocks', link: '/hardware/clocks' }
					]
				}
			],
			'/internals/': [
				{
					text: 'Internals',
					items: [
						{ text: 'Overview', link: '/internals/' },
						{ text: 'How Flows Are Built', link: '/internals/transform' },
						{ text: 'Creating Nodes', link: '/internals/creating-nodes' },
						{ text: 'Manifests', link: '/internals/manifests' },
						{ text: 'Runtime Notes', link: '/internals/runtime' },
						{ text: 'Testing', link: '/internals/testing' }
					]
				}
			]
		},
		outline: { level: [2, 3] },
		search: { provider: 'local' },
		socialLinks: [
			{ icon: 'github', link: repo }
		],
		editLink: {
			pattern: `${repo}/edit/main/docs/:path`,
			text: 'Edit this page on GitHub'
		},
		footer: {
			message: 'Node-RED is a trademark of the OpenJS Foundation. Node-RED MCU Edition is an independent project.',
			copyright: 'Copyright 2022-2026 Moddable Tech, Inc.'
		}
	}
})
