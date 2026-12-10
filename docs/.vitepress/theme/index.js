import DefaultTheme from 'vitepress/theme-without-fonts'
import { onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useRoute } from 'vitepress'
import mediumZoom from 'medium-zoom'
import '@fontsource-variable/open-sans'
import '@fontsource-variable/roboto-slab'
import './custom.css'

export default {
	extends: DefaultTheme,
	setup() {
		const route = useRoute()
		let zoom

		// an image shown smaller than its pixel size opens at full size when clicked
		const attach = () => {
			zoom ??= mediumZoom({ margin: 24, background: 'rgba(0, 0, 0, 0.8)' })
			zoom.detach()
			for (const image of document.querySelectorAll('.vp-doc img:not(.node)')) {
				const check = () => {
					if (image.naturalWidth > image.width * 1.1)
						zoom.attach(image)
				}
				if (image.complete)
					check()
				else
					image.addEventListener('load', check, { once: true })
			}
		}

		// the image of a node sits beside its heading, or below when the heading leaves no room
		const place = () => {
			for (const image of document.querySelectorAll('.vp-doc h2 + img.node')) {
				const heading = image.previousElementSibling
				const text = document.createRange()
				text.selectNodeContents(heading)
				const room = heading.getBoundingClientRect().right - text.getBoundingClientRect().right
				image.classList.toggle('below', room < image.width + 16)
			}
		}
		const update = () => {
			attach()
			place()
		}
		onMounted(() => {
			update()
			document.fonts?.ready.then(place)		// the width of a heading changes when its font loads
			window.addEventListener('resize', place)
		})
		onUnmounted(() => window.removeEventListener('resize', place))
		watch(() => route.path, () => nextTick(update))
	}
}
