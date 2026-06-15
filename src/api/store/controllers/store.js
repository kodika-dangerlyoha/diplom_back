'use strict'

const GAME_POPULATE = {
	coverImage: true,
	headerImage: true,
	developer: true,
	publisher: true,
	series: true,
	genres: true,
	tags: true,
	platforms: true,
}

const USER_POPULATE = {
	avatar: true,
	cart: { populate: GAME_POPULATE },
	favoriteGames: { populate: GAME_POPULATE },
	library: { populate: GAME_POPULATE },
}

async function getFullUser(strapi, id) {
	return strapi.db.query('plugin::users-permissions.user').findOne({
		where: { id },
		populate: USER_POPULATE,
	})
}

function snapshotFromGame(game) {
	return {
		id: game.documentId || game.id,
		productId: game.documentId || game.id,
		numericId: game.id,
		itemType: 'game',
		type: 'game',
		title: game.title,
		name: game.title,
		slug: game.slug,
		price: Number(game.price || 0),
		newPrice: Number(game.price || 0),
		oldPrice: Number(game.oldPrice || 0),
		discountPercent: Number(game.discountPercent || 0),
		imageUrl: game.headerImageUrl || game.coverImageUrl || '',
		imgH: game.headerImageUrl || game.coverImageUrl || '',
		imgW: game.coverImageUrl || game.headerImageUrl || '',
		steamUrl: game.steamUrl || '',
	}
}

function snapshotFromChild(item, itemType, fallback = null) {
	const baseId = item.documentId || item.id || item.slug
	return {
		id: `${itemType}:${baseId}`,
		productId: baseId,
		itemType,
		type: itemType,
		title: item.title,
		name: item.title,
		slug: item.slug,
		price: Number(item.price || 0),
		newPrice: Number(item.price || 0),
		oldPrice: Number(item.oldPrice || 0),
		discountPercent: Number(item.discountPercent || 0),
		imageUrl: item.imageUrl || fallback?.headerImageUrl || fallback?.coverImageUrl || '',
		imgH: item.imageUrl || fallback?.headerImageUrl || fallback?.coverImageUrl || '',
		imgW: item.imageUrl || fallback?.coverImageUrl || fallback?.headerImageUrl || '',
		steamUrl: item.steamUrl || fallback?.steamUrl || '',
		parentGameSlug: fallback?.slug || '',
		parentGameTitle: fallback?.title || '',
	}
}

async function findGame(strapi, gameId, populate = {}) {
	const stringId = String(gameId || '')
	const where = Number.isFinite(Number(stringId)) ? { id: Number(stringId) } : { $or: [{ documentId: stringId }, { slug: stringId }] }
	return strapi.db.query('api::game.game').findOne({ where, populate })
}

async function findChildItem(strapi, rawId, type) {
	const itemType = type === 'edition' ? 'edition' : 'dlc'
	const uid = itemType === 'edition' ? 'api::edition.edition' : 'api::dlc.dlc'
	const stringId = String(rawId || '').replace(`${itemType}:`, '')
	const where = Number.isFinite(Number(stringId)) ? { id: Number(stringId) } : { $or: [{ documentId: stringId }, { slug: stringId }] }
	const item = await strapi.db.query(uid).findOne({
		where,
		populate: { game: true, image: true },
	})
	if (!item) return null
	const game = item.game
		? await strapi.db.query('api::game.game').findOne({ where: { id: item.game.id }, populate: GAME_POPULATE })
		: null
	return snapshotFromChild(item, itemType, game)
}

async function resolveItem(strapi, gameId, snapshot) {
	const explicitType = snapshot?.itemType || snapshot?.type
	const id = String(gameId || snapshot?.id || '')
	if (id.startsWith('dlc:') || explicitType === 'dlc') return findChildItem(strapi, id, 'dlc')
	if (id.startsWith('edition:') || explicitType === 'edition') return findChildItem(strapi, id, 'edition')
	const game = await findGame(strapi, id, GAME_POPULATE)
	return game ? snapshotFromGame(game) : null
}

function gameIds(list) {
	return (list || []).map((game) => game.id)
}

function mergeGameRelations(currentGames, item, state) {
	if (item.itemType !== 'game') return gameIds(currentGames)
	const numeric = Number(item.numericId || item.productId || item.id)
	if (!Number.isFinite(numeric)) return gameIds(currentGames)
	const current = gameIds(currentGames)
	return state
		? [...new Set([...current, numeric])]
		: current.filter((id) => id !== numeric)
}

function toggleJsonItem(list, item) {
	const current = Array.isArray(list) ? list : []
	const exists = current.some((entry) => String(entry.id) === String(item.id))
	const next = exists ? current.filter((entry) => String(entry.id) !== String(item.id)) : [item, ...current]
	return { next, state: !exists }
}

module.exports = {
	async me(ctx) {
		if (!ctx.state.user) return ctx.unauthorized()
		const user = await getFullUser(strapi, ctx.state.user.id)
		ctx.body = { user }
	},

	async toggle(ctx) {
		if (!ctx.state.user) return ctx.unauthorized()
		const { type, gameId, item: snapshot } = ctx.request.body || {}
		const relationField = type === 'favorite' ? 'favoriteGames' : 'cart'
		const jsonField = type === 'favorite' ? 'favoriteItems' : 'cartItems'
		const item = await resolveItem(strapi, gameId, snapshot)
		if (!item) return ctx.notFound('Game item not found')

		const user = await getFullUser(strapi, ctx.state.user.id)
		const { next, state } = toggleJsonItem(user[jsonField], item)
		const relation = mergeGameRelations(user[relationField], item, state)

		await strapi.db.query('plugin::users-permissions.user').update({
			where: { id: ctx.state.user.id },
			data: {
				[jsonField]: next,
				[relationField]: relation,
			},
		})

		ctx.body = { user: await getFullUser(strapi, ctx.state.user.id), state }
	},

	async profile(ctx) {
		if (!ctx.state.user) return ctx.unauthorized()
		const body = ctx.request.body || {}
		const data = {}
		if (typeof body.username === 'string' && body.username.trim()) data.username = body.username.trim()
		if (typeof body.steamTradeLink === 'string') data.steamTradeLink = body.steamTradeLink.trim()

		await strapi.db.query('plugin::users-permissions.user').update({
			where: { id: ctx.state.user.id },
			data,
		})

		ctx.body = { user: await getFullUser(strapi, ctx.state.user.id) }
	},
}
