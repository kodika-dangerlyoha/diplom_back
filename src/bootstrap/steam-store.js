'use strict'

const DEFAULT_LANGUAGE = process.env.STEAM_STORE_LANGUAGE || 'russian'
const DEFAULT_COUNTRY = process.env.STEAM_STORE_CC || 'ru'
const FALLBACK_COUNTRIES = (process.env.STEAM_STORE_FALLBACK_CC || 'us,kz,tr')
	.split(',')
	.map((item) => item.trim().toLowerCase())
	.filter(Boolean)

function steamAppIdFromUrl(value) {
	const match = String(value || '').match(/store\.steampowered\.com\/app\/(\d+)/i)
	return match?.[1] || ''
}

function steamRequirementsToHtml(value) {
	if (!value) return ''
	if (typeof value === 'string') return value
	if (Array.isArray(value)) return value.filter(Boolean).join('\n')
	if (typeof value === 'object') {
		return [value.minimum, value.recommended]
			.filter((item) => typeof item === 'string' && item.trim())
			.join('\n')
	}
	return ''
}

async function fetchSteamAppDetailsForCountry(appId, country) {
	const params = new URLSearchParams({
		appids: String(appId),
		l: DEFAULT_LANGUAGE,
		cc: country,
	})
	const controller = new AbortController()
	const timer = setTimeout(() => controller.abort(), 12000)
	try {
		const res = await fetch(`https://store.steampowered.com/api/appdetails?${params.toString()}`, {
			headers: { Accept: 'application/json' },
			signal: controller.signal,
		})
		if (!res.ok) return null
		const json = await res.json()
		const payload = json?.[String(appId)]
		if (!payload?.success || !payload?.data) return null
		const data = payload.data
		return {
			steamAppId: String(appId),
			description: data.about_the_game || data.detailed_description || '',
			shortDescription: data.short_description || '',
			systemRequirements: steamRequirementsToHtml(data.pc_requirements),
		}
	} catch {
		return null
	} finally {
		clearTimeout(timer)
	}
}

async function fetchSteamAppDetails(appId) {
	if (!appId || typeof fetch !== 'function') return null
	const countries = [DEFAULT_COUNTRY, ...FALLBACK_COUNTRIES].filter(
		(country, index, list) => country && list.indexOf(country) === index
	)
	for (const country of countries) {
		const details = await fetchSteamAppDetailsForCountry(appId, country)
		if (details) return details
	}
	return null
}

async function enrichGamePayloadsWithSteam(gamePayloads, strapi) {
	if (process.env.SEED_STEAM_DETAILS === 'false') return gamePayloads
	const cache = new Map()
	const enriched = []
	for (const payload of gamePayloads) {
		const appId = payload.steamAppId || steamAppIdFromUrl(payload.steamUrl)
		if (!appId) {
			enriched.push(payload)
			continue
		}
		if (!cache.has(appId)) cache.set(appId, await fetchSteamAppDetails(appId))
		const details = cache.get(appId)
		if (!details) {
			strapi?.log?.warn?.(`[seed] Steam appdetails unavailable for ${payload.slug} (${appId}); fallback data kept.`)
			enriched.push({ ...payload, steamAppId: appId })
			continue
		}
		enriched.push({
			...payload,
			steamAppId: appId,
			description: details.description || payload.description,
			shortDescription: details.shortDescription || payload.shortDescription,
			systemRequirements: details.systemRequirements || payload.systemRequirements,
		})
	}
	return enriched
}

module.exports = {
	enrichGamePayloadsWithSteam,
	steamAppIdFromUrl,
}
