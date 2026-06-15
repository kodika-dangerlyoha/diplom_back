'use strict'

const configurePermissions = require('./bootstrap/permissions')
const seed = require('./bootstrap/seed')

module.exports = {
	async bootstrap({ strapi }) {
		await configurePermissions(strapi)
		if (String(process.env.SEED_DATABASE).toLowerCase() === 'true') {
			await seed(strapi)
		}
	},
}
