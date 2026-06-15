'use strict'

module.exports = async (policyContext) => {
	if (policyContext.state?.user) return true

	try {
		const token = await strapi.plugin('users-permissions').service('jwt').getToken(policyContext)
		if (!token?.id) return false
		const user = await strapi.plugin('users-permissions').service('user').fetchAuthenticatedUser(token.id)
		if (!user) return false
		policyContext.state.user = user
		return true
	} catch {
		return false
	}
}
