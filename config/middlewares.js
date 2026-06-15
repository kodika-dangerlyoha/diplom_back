'use strict'

module.exports = ({ env }) => [
	'strapi::logger',
	'strapi::errors',
	{
		name: 'strapi::security',
		config: {
			contentSecurityPolicy: {
				useDefaults: true,
				directives: {
					'connect-src': ["'self'", 'https:', 'http:'],
					'img-src': ["'self'", 'data:', 'blob:', 'https:', 'http:'],
					'media-src': ["'self'", 'data:', 'blob:', 'https:', 'http:'],
					upgradeInsecureRequests: null,
				},
			},
		},
	},
	{
		name: 'strapi::cors',
		config: {
			origin: [env('FRONTEND_URL', 'http://localhost:3000')],
			headers: '*',
		},
	},
	'strapi::poweredBy',
	'strapi::query',
	'strapi::body',
	'strapi::session',
	'strapi::favicon',
	'strapi::public',
]
