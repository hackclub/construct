import { redirect } from '@sveltejs/kit';
import { sha256 } from '@oslojs/crypto/sha2';
import { encodeHexLowerCase } from '@oslojs/encoding';
import { invalidateSession, deleteSessionTokenCookie, sessionCookieName } from '$lib/server/auth';

export async function GET(event) {
	const sessionToken = event.cookies.get(sessionCookieName);

	if (sessionToken) {
		await invalidateSession(encodeHexLowerCase(sha256(new TextEncoder().encode(sessionToken))));
		deleteSessionTokenCookie(event);
	}

	return redirect(302, "/");
}
