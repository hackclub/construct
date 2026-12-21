import * as env from '$app/env/public';
import * as Sentry from '@sentry/sveltekit';

Sentry.init({
	dsn:
		env.PUBLIC_ENV && env.PUBLIC_ENV != 'dev'
			? 'https://7caab434460a1585f4c87baa1a692427@o40609.ingest.us.sentry.io/4510461147742208'
			: '',

	integrations: [Sentry.consoleLoggingIntegration({ levels: ['log', 'warn', 'error'] })],

	tracesSampleRate: 1.0,

	environment: env.PUBLIC_ENV ?? 'dev',

	// uncomment the line below to enable Spotlight (https://spotlightjs.com)
	// spotlight: import.meta.env.DEV,
});

// export const handleError = Sentry.handleErrorWithSentry();
