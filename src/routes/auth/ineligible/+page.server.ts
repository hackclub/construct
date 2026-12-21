import * as env from '$app/env/private';

export function load() {
	return {
		idvDomain: env.IDV_DOMAIN
	};
}
