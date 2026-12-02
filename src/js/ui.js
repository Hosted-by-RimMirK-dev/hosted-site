// Ссылки языков сохраняют якорь.
// Копирует ссылку на раздел.
// Показывает разделы при прокрутке.
export function initUi() {
	const languageLinks = [...document.querySelectorAll('.language-switcher__link')]

	languageLinks.forEach((languageLink) => {
		languageLink.dataset.basePath = languageLink.getAttribute('href')
	})

	function syncAnchor() {
		languageLinks.forEach((languageLink) => {
			languageLink.href = languageLink.dataset.basePath + location.hash
		})
	}

	syncAnchor()
	addEventListener('hashchange', syncAnchor)

	const sectionHeadings = [...document.querySelectorAll('.section-title--copyable')]

	sectionHeadings.forEach((sectionHeading) => {
		const section = sectionHeading.closest('section')
		if (!section?.id) return

		function showCopiedState() {
			sectionHeading.classList.add('section-title--copied')
			setTimeout(() => {
				sectionHeading.classList.remove('section-title--copied')
			}, 1000)
		}

		function setSectionHash() {
			history.replaceState(null, '', `#${encodeURIComponent(section.id)}`)
		}

		function copySectionLink() {
			const sectionUrl = `${location.origin}${location.pathname}#${encodeURIComponent(section.id)}`

			if (navigator.clipboard) {
				navigator.clipboard.writeText(sectionUrl).then(showCopiedState, () => {
					setSectionHash()
					showCopiedState()
				})
				return
			}

			setSectionHash()
			showCopiedState()
		}

		sectionHeading.addEventListener('click', copySectionLink)
		sectionHeading.addEventListener('keydown', (event) => {
			if (event.key !== 'Enter' && event.key !== ' ') return
			event.preventDefault()
			copySectionLink()
		})
	})

	const sections = [...document.querySelectorAll('.page-section:not(.page-section--hero)')]

	if (
		!('IntersectionObserver' in window) ||
		matchMedia('(prefers-reduced-motion: reduce)').matches
	) {
		return
	}

	sections.forEach((section) => section.classList.add('section-reveal'))

	const observer = new IntersectionObserver(
		(entries) => {
			entries.forEach((entry) => {
				if (!entry.isIntersecting) return
				entry.target.classList.add('section-reveal--visible')
				observer.unobserve(entry.target)
			})
		},
		{ threshold: 0.06 }
	)

	sections.forEach((section) => observer.observe(section))
}
