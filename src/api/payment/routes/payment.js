'use strict'

module.exports = {
	routes: [
		{
			method: 'POST',
			path: '/payments/init',
			handler: 'payment.init',
			config: { auth: false, policies: ['global::is-authenticated'] },
		},
		{
			method: 'POST',
			path: '/payments/confirm',
			handler: 'payment.confirm',
			config: { auth: false, policies: ['global::is-authenticated'] },
		},
		{
			method: 'POST',
			path: '/payments/cancel',
			handler: 'payment.cancel',
			config: { auth: false, policies: ['global::is-authenticated'] },
		},
		{
			method: 'POST',
			path: '/payments/webhook',
			handler: 'payment.webhook',
			config: { auth: false },
		},
	],
}
