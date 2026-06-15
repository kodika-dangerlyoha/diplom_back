'use strict'

async function ensurePermission(strapi, role, action) {
	const existing = await strapi.db.query('plugin::users-permissions.permission').findOne({
		where: { action, role: role.id },
	})
	if (existing) {
		if (!existing.enabled) {
			await strapi.db.query('plugin::users-permissions.permission').update({
				where: { id: existing.id },
				data: { enabled: true },
			})
		}
		return
	}
	await strapi.db.query('plugin::users-permissions.permission').create({
		data: {
			action,
			role: role.id,
			enabled: true,
			policy: '',
		},
	})
}

module.exports = async function configurePermissions(strapi) {
	const roles = await strapi.db.query('plugin::users-permissions.role').findMany()
	const publicRole = roles.find((role) => role.type === 'public')
	const authenticatedRole = roles.find((role) => role.type === 'authenticated')
	if (!publicRole || !authenticatedRole) return

	const publicActions = [
		'api::game.game.find',
		'api::game.game.findOne',
		'api::genre.genre.find',
		'api::genre.genre.findOne',
		'api::tag.tag.find',
		'api::tag.tag.findOne',
		'api::platform.platform.find',
		'api::platform.platform.findOne',
		'api::developer.developer.find',
		'api::developer.developer.findOne',
		'api::publisher.publisher.find',
		'api::publisher.publisher.findOne',
		'api::game-series.game-serie.find',
		'api::game-series.game-serie.findOne',
		'api::dlc.dlc.find',
		'api::dlc.dlc.findOne',
		'api::edition.edition.find',
		'api::edition.edition.findOne',
	]

	const authenticatedActions = [
		...publicActions,
		'api::order.order.find',
		'api::order.order.findOne',
		'api::order.order.me',
		'api::store.store.me',
		'api::store.store.toggle',
		'api::store.store.profile',
		'api::payment.payment.init',
		'api::payment.payment.confirm',
		'api::payment.payment.cancel',
	]

	for (const action of publicActions) await ensurePermission(strapi, publicRole, action)
	for (const action of authenticatedActions) await ensurePermission(strapi, authenticatedRole, action)
}
