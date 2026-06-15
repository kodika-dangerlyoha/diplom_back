'use strict'

const { createCoreController } = require('@strapi/strapi').factories

module.exports = createCoreController('api::order.order', ({ strapi }) => ({
	async me(ctx) {
		if (!ctx.state.user) return ctx.unauthorized()
		const orders = await strapi.db.query('api::order.order').findMany({
			where: { user: ctx.state.user.id },
			populate: {
				games: {
					populate: {
						coverImage: true,
						headerImage: true,
						developer: true,
						publisher: true,
						series: true,
						genres: true,
						tags: true,
						platforms: true,
					},
				},
			},
			orderBy: { createdAt: 'desc' },
		})
		ctx.body = { orders }
	},
}))
