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

async function findGames(strapi, ids) {
	const uniqueIds = [...new Set((ids || []).map(String).filter(Boolean))]
	if (!uniqueIds.length) return []
	const numeric = uniqueIds.filter((id) => Number.isFinite(Number(id))).map(Number)
	const documents = uniqueIds.filter((id) => !Number.isFinite(Number(id)))
	const games = []
	if (numeric.length) {
		games.push(
			...(await strapi.db.query('api::game.game').findMany({
				where: { id: { $in: numeric } },
				populate: GAME_POPULATE,
			}))
		)
	}
	if (documents.length) {
		games.push(
			...(await strapi.db.query('api::game.game').findMany({
				where: { documentId: { $in: documents } },
				populate: GAME_POPULATE,
			}))
		)
	}
	return games
}

async function getUser(strapi, id) {
	return strapi.db.query('plugin::users-permissions.user').findOne({
		where: { id },
		populate: {
			cart: { populate: GAME_POPULATE },
			library: { populate: GAME_POPULATE },
		},
	})
}

async function findOrder(strapi, orderId, userId) {
	const where = Number.isFinite(Number(orderId)) ? { id: Number(orderId) } : { documentId: String(orderId) }
	return strapi.db.query('api::order.order').findOne({
		where: { ...where, user: userId },
		populate: { games: { populate: GAME_POPULATE } },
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

function sanitizeItem(item) {
	const type = item.itemType || item.type || 'game'
	return {
		id: String(item.id || item.documentId || item.slug || ''),
		productId: item.productId || item.documentId || item.numericId || item.slug || item.id,
		numericId: item.numericId,
		itemType: type,
		type,
		title: item.title || item.name || '',
		name: item.name || item.title || '',
		slug: item.slug || '',
		price: Number(item.price ?? item.newPrice ?? 0),
		newPrice: Number(item.newPrice ?? item.price ?? 0),
		oldPrice: Number(item.oldPrice || 0),
		discountPercent: Number(item.discountPercent || 0),
		imageUrl: item.imageUrl || item.imgH || item.imgW || item.image || '',
		imgH: item.imgH || item.imageUrl || item.image || '',
		imgW: item.imgW || item.imageUrl || item.image || '',
		steamUrl: item.steamUrl || item.steamLink || '',
		parentGameSlug: item.parentGameSlug || '',
		parentGameTitle: item.parentGameTitle || '',
	}
}

function totalPrice(items) {
	return items.reduce((sum, item) => sum + Number(item.price ?? item.newPrice ?? 0), 0)
}

function gameRequestIds(items) {
	return items
		.filter((item) => (item.itemType || item.type || 'game') === 'game')
		.map((item) => item.numericId || item.productId || item.id)
		.filter(Boolean)
}

function orderPaymentId(order) {
	return `${process.env.PAYMENT_PROVIDER || 'mock'}_${order.documentId || order.id}`
}

module.exports = {
	async init(ctx) {
		if (!ctx.state.user) return ctx.unauthorized()
		const user = await getUser(strapi, ctx.state.user.id)
		const body = ctx.request.body || {}
		const requestItems = Array.isArray(body.items) ? body.items.map(sanitizeItem).filter((item) => item.id || item.productId) : []
		const storedItems = Array.isArray(user.cartItems) ? user.cartItems.map(sanitizeItem).filter((item) => item.id || item.productId) : []
		const fallbackGames = body.gameIds?.length ? await findGames(strapi, body.gameIds) : user.cart || []
		const items = requestItems.length ? requestItems : storedItems.length ? storedItems : fallbackGames.map(snapshotFromGame)
		if (!items.length) return ctx.badRequest('Cart is empty')
		const games = await findGames(strapi, gameRequestIds(items))

		const provider = body.paymentProvider || process.env.PAYMENT_PROVIDER || 'mock'
		const order = await strapi.db.query('api::order.order').create({
			data: {
				user: user.id,
				games: games.map((game) => game.id),
				items,
				totalPrice: totalPrice(items),
				status: 'pending',
				paymentProvider: provider,
				paymentPayload: { provider, mode: 'dev-widget' },
			},
			populate: { games: { populate: GAME_POPULATE } },
		})

		const paymentId = orderPaymentId(order)
		const updated = await strapi.db.query('api::order.order').update({
			where: { id: order.id },
			data: { paymentId },
			populate: { games: { populate: GAME_POPULATE } },
		})

		const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:3000').replace(/\/+$/, '')
		ctx.body = {
			order: updated,
			provider,
			paymentId,
			widget: {
				type: 'redirect',
				redirectUrl: `${frontendUrl}/payment/success?orderId=${updated.documentId || updated.id}`,
				failUrl: `${frontendUrl}/payment/fail?orderId=${updated.documentId || updated.id}`,
			},
		}
	},

	async confirm(ctx) {
		if (!ctx.state.user) return ctx.unauthorized()
		const { orderId, paymentId } = ctx.request.body || {}
		const order = await findOrder(strapi, orderId, ctx.state.user.id)
		if (!order) return ctx.notFound('Order not found')
		const user = await getUser(strapi, ctx.state.user.id)
		const libraryIds = new Set((user.library || []).map((game) => game.id))
		order.games.forEach((game) => libraryIds.add(game.id))

		await strapi.db.query('plugin::users-permissions.user').update({
			where: { id: user.id },
			data: {
				cart: [],
				cartItems: [],
				library: [...libraryIds],
			},
		})

		const paid = await strapi.db.query('api::order.order').update({
			where: { id: order.id },
			data: {
				status: 'paid',
				paymentId: paymentId || order.paymentId || orderPaymentId(order),
			},
			populate: { games: { populate: GAME_POPULATE } },
		})

		ctx.body = { order: paid, user: await getUser(strapi, user.id) }
	},

	async cancel(ctx) {
		if (!ctx.state.user) return ctx.unauthorized()
		const { orderId, status = 'failed' } = ctx.request.body || {}
		const order = await findOrder(strapi, orderId, ctx.state.user.id)
		if (!order) return ctx.notFound('Order not found')
		const updated = await strapi.db.query('api::order.order').update({
			where: { id: order.id },
			data: { status: status === 'cancelled' ? 'cancelled' : 'failed' },
			populate: { games: { populate: GAME_POPULATE } },
		})
		ctx.body = { order: updated }
	},

	async webhook(ctx) {
		const signature = ctx.request.headers['x-payment-signature']
		if (process.env.PAYMENT_WEBHOOK_SECRET && signature !== process.env.PAYMENT_WEBHOOK_SECRET) {
			return ctx.unauthorized('Invalid webhook signature')
		}
		const { orderId, status, paymentId } = ctx.request.body || {}
		const where = Number.isFinite(Number(orderId)) ? { id: Number(orderId) } : { documentId: String(orderId) }
		const order = await strapi.db.query('api::order.order').findOne({ where })
		if (!order) return ctx.notFound('Order not found')
		const nextStatus = status === 'paid' ? 'paid' : status === 'cancelled' ? 'cancelled' : 'failed'
		const updated = await strapi.db.query('api::order.order').update({
			where: { id: order.id },
			data: { status: nextStatus, paymentId: paymentId || order.paymentId },
		})
		ctx.body = { ok: true, order: updated }
	},
}
