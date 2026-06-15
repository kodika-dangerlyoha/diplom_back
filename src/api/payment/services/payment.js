'use strict'

module.exports = {
	provider() {
		return process.env.PAYMENT_PROVIDER || 'mock'
	},
}
