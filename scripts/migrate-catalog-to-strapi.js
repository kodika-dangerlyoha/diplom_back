'use strict'

const path = require('path')
const { compileStrapi, createStrapi } = require('@strapi/core')

const GAME_UID = 'api::game.game'
const CHILD_UIDS = ['api::dlc.dlc', 'api::edition.edition']

const gameMedia = {
	'war-thunder': { key: 'warthunder', screenshots: 6, fullTrailer: 'mp4' },
	'counter-strike-2': { key: 'cs2', screenshots: 8 },
	'pubg-battlegrounds': { key: 'pubg', screenshots: 8, fullTrailer: 'mp4' },
	ghosts: { key: 'phasmophobia', screenshots: 8 },
	'elden-ring': { key: 'eldenring', screenshots: 6 },
	'cyberpunk-2077': { key: 'cyberpunk', screenshots: 8 },
	'baldurs-gate-3': { key: 'baldursgate', screenshots: 6 },
	'stardew-valley': { key: 'stardewvalley', screenshots: 4 },
}

function mediaData(slug, currentTrailerUrl = '') {
	const media = gameMedia[slug]
	if (!media) return null

	const { key, screenshots, fullTrailer } = media
	return {
		coverImageUrl: `/media/card/vert/${key}.jpg`,
		headerImageUrl: `/media/inPage/${key}.jpg`,
		mainCapsuleUrl: `/media/card/horiz/${key}.jpg`,
		libraryCapsuleUrl: `/media/card/vert/${key}.jpg`,
		libraryHeroUrl: `/media/hero/horiz/${key}.jpg`,
		bannerVertUrl: `/media/hero/vert/${key}.jpg`,
		topImgParalaxBlockImageUrl: `/media/hero/horiz/${key}.jpg`,
		screenshotsUrls: Array.from(
			{ length: screenshots },
			(_, index) => `/media/screenshots/${key}${index + 1}.jpg`
		),
		microTrailerUrl: `/media/treilers/small/${key}.webm`,
		trailerUrl: fullTrailer ? `/media/treilers/full/${key}.${fullTrailer}` : currentTrailerUrl,
	}
}

function relationValue(value) {
	if (Array.isArray(value)) return value.map((item) => item?.documentId || item?.id).filter(Boolean)
	return value?.documentId || value?.id || null
}

function entryData(strapi, uid, entry, overrides = {}) {
	const attributes = strapi.contentType(uid).attributes
	const data = {}

	for (const [name, attribute] of Object.entries(attributes)) {
		if (attribute.type === 'media' || attribute.mappedBy) continue

		if (attribute.type === 'relation') {
			const relation = relationValue(entry[name])
			if (relation !== null && (!Array.isArray(relation) || relation.length)) data[name] = relation
			continue
		}

		if (entry[name] !== undefined) data[name] = entry[name]
	}

	return { ...data, ...overrides }
}

async function migrateGames(strapi) {
	const populate = ['genres', 'tags', 'platforms', 'developer', 'publisher', 'series']
	const publishedGames = await strapi.db.query(GAME_UID).findMany({
		where: { publishedAt: { $notNull: true } },
		populate,
	})

	for (const game of publishedGames) {
		if (game.slug === 'game' && game.title === 'jehbcgerywurvgube') {
			await strapi.documents(GAME_UID).delete({ documentId: game.documentId })
			strapi.log.info(`[catalog:migrate] Removed non-catalog game "${game.title}"`)
			continue
		}

		const media = mediaData(game.slug, game.trailerUrl) || {}
		if (Object.keys(media).length) {
			await strapi.db.query(GAME_UID).update({
				where: { id: game.id },
				data: media,
			})
		}
		await strapi.documents(GAME_UID).update({
			documentId: game.documentId,
			status: 'draft',
			data: entryData(strapi, GAME_UID, game, media),
		})
		strapi.log.info(`[catalog:migrate] Game ready in Strapi: ${game.title}`)
	}
}

async function migrateChildren(strapi, uid) {
	const publishedItems = await strapi.db.query(uid).findMany({
		where: { publishedAt: { $notNull: true } },
		populate: ['game'],
	})

	for (const item of publishedItems) {
		const media = mediaData(item.game?.slug)
		const mediaOverrides = media
			? {
				mainCapsuleUrl: media.mainCapsuleUrl,
				libraryCapsuleUrl: media.libraryCapsuleUrl,
			}
			: {}

		await strapi.db.query(uid).update({
			where: { id: item.id },
			data: mediaOverrides,
		})
		await strapi.documents(uid).update({
			documentId: item.documentId,
			status: 'draft',
			data: entryData(strapi, uid, item, mediaOverrides),
		})
		strapi.log.info(`[catalog:migrate] ${strapi.contentType(uid).info.displayName} ready: ${item.title}`)
	}
}

async function verify(strapi) {
	const result = {}
	for (const uid of [GAME_UID, ...CHILD_UIDS]) {
		const drafts = await strapi.documents(uid).count({ status: 'draft' })
		const published = await strapi.documents(uid).count({ status: 'published' })
		result[strapi.contentType(uid).info.displayName] = { drafts, published }
	}
	return result
}

async function main() {
	process.chdir(path.resolve(__dirname, '..'))
	const appContext = await compileStrapi()
	const strapi = await createStrapi(appContext).load()

	try {
		await migrateGames(strapi)
		for (const uid of CHILD_UIDS) await migrateChildren(strapi, uid)
		const result = await verify(strapi)
		console.log('[catalog:migrate] Completed:', JSON.stringify(result))
	} finally {
		await strapi.destroy()
	}
}

main().catch((error) => {
	console.error('[catalog:migrate] Failed:', error)
	process.exitCode = 1
})
