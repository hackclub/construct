import { defineEnvVars } from '@sveltejs/kit/env';

const optional = { schema: (value: string | undefined) => value };
const text = { schema: (value: string | undefined) => value ?? '' };

export const variables = defineEnvVars({
	DATABASE_URL: text,
	APP_SECRET_KEY: text,
	IDV_DOMAIN: text,
	IDV_CLIENT_ID: text,
	IDV_CLIENT_SECRET: text,
	SLACK_BOT_TOKEN: text,
	S3_API_URL: text,
	S3_ACCESS_KEY_ID: text,
	S3_SECRET_ACCESS_KEY: text,
	S3_BUCKET_NAME: text,
	S3_PUBLIC_URL: text,
	AIRTABLE_BASE: text,
	AIRTABLE_TOKEN: optional,
	BETA_CHANNEL_ID: optional,
	CLUBS_API_KEY: optional,
	LOGIN_IDV_BYPASS_SLACK_IDS: optional,
	PRINTABLES_ALLOWED_LICENSES_ID: optional,
	PXL_API_KEY: optional,
	RACK_ATTACK_BYPASS: optional,
	SUPER_ADMIN_SLACK_ID: optional,
	PUBLIC_ENV: { ...optional, public: true },
	PUBLIC_COMMIT: { ...optional, public: true }
});
