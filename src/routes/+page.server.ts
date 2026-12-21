import * as env from '$app/env/private';

export function load({ locals }) {
	return {
		loggedIn: locals.session !== null,
		idvDomain: env.IDV_DOMAIN,
	};
}
