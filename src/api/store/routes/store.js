'use strict'

module.exports = {
	routes: [
		{
			method: 'GET',
			path: '/store/me',
			handler: 'store.me',
			config: { auth: false, policies: ['global::is-authenticated'] },
		},
		{
			method: 'POST',
			path: '/store/toggle',
			handler: 'store.toggle',
			config: { auth: false, policies: ['global::is-authenticated'] },
		},
		{
			method: 'PUT',
			path: '/store/profile',
			handler: 'store.profile',
			config: { auth: false, policies: ['global::is-authenticated'] },
		},
	],
}
