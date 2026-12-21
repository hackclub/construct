import { db } from '$lib/server/db/index.js';
import { ovenpheusLog, user } from '$lib/server/db/schema.js';
import { error, redirect } from '@sveltejs/kit';
import { and, eq, gte, sql } from 'drizzle-orm';
import type { Actions } from './$types';
import { BRICKS_PER_HOUR, BRICKS_PER_HOUR_CONVERTED, CLAY_PER_HOUR } from '$lib/defs';

export async function load({ locals }) {
	if (!locals.user) {
		throw error(500);
	}

	return {};
}

export const actions = {
	default: async ({ locals, request }) => {
		if (!locals.user) {
			throw error(500);
		}

		const data = await request.formData();
		const clay = data.get('clay');

		const parsedClay = parseInt(clay?.toString() ?? '');

		if (!parsedClay || parsedClay <= 0) {
			return error(400, { message: 'invalid clay' });
		}

		const bricks =
			(parsedClay / CLAY_PER_HOUR) *
			(locals.user.hasBasePrinter ? BRICKS_PER_HOUR : BRICKS_PER_HOUR_CONVERTED);

		const [converted] = await db.transaction(async (tx) => {
			const updated = await tx
				.update(user)
				.set({
					clay: sql`${user.clay} - ${parsedClay}`,
					brick: sql`${user.brick} + ${bricks}`
				})
				.where(and(eq(user.id, locals.user!.id), gte(user.clay, parsedClay)))
				.returning({ id: user.id });

			if (updated.length) {
				await tx.insert(ovenpheusLog).values({
					userId: locals.user!.id,
					clay: parsedClay,
					bricksReceived: bricks
				});
			}

			return updated;
		});

		if (!converted) {
			return error(400, { message: 'invalid clay' });
		}

		return redirect(302, '/dashboard/market');
	}
} satisfies Actions;
