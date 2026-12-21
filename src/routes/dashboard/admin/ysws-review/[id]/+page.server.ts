import { db } from '$lib/server/db/index.js';
import { project, user, devlog, t2Review, legionReview, ship } from '$lib/server/db/schema.js';
import { error, fail, redirect } from '@sveltejs/kit';
import { eq, and, asc, sql, desc } from 'drizzle-orm';
import type { Actions } from './$types';
import { sendSlackDM } from '$lib/server/slack.js';
import { airtableBase } from '$lib/server/airtable';
import * as env from '$app/env/private';
import { decrypt } from '$lib/server/encryption';
import { getUserData } from '$lib/server/idvUserData';
import { getReviewHistory } from '../../getReviewHistory.server';
import { calculatePayouts } from '$lib/currency';
import { isValidUrl } from '$lib/utils';
import { sanitizeUrl } from '@braintree/sanitize-url';
import { T2_PAYOUT_CLAY } from '$lib/defs';

export async function load({ locals, params }) {
	if (!locals.user) {
		throw error(500);
	}
	if (!locals.user.hasT2Review) {
		throw error(403, { message: 'oi get out' });
	}

	const id: number = parseInt(params.id);

	const [queriedProject] = await db
		.select({
			project: {
				id: project.id,
				name: project.name,
				description: project.description,

				url: project.url,
				editorFileType: project.editorFileType,
				editorUrl: project.editorUrl,
				uploadedFileUrl: project.uploadedFileUrl,
				modelFile: project.modelFile,
				doubleDippingWith: project.doubleDippingWith,

				submittedToAirtable: project.submittedToAirtable,

				createdAt: project.createdAt,
				updatedAt: project.updatedAt,
				status: project.status
			},
			user: {
				id: user.id,
				name: user.name,
				slackID: user.slackId,
				trust: user.trust,
				hackatimeTrust: user.hackatimeTrust
			},
			timeSpent: sql<number>`COALESCE(SUM(${devlog.timeSpent}), 0)`,
			devlogCount: sql<number>`COALESCE(COUNT(${devlog.id}), 0)`
		})
		.from(project)
		.leftJoin(devlog, and(eq(project.id, devlog.projectId), eq(devlog.deleted, false)))
		.leftJoin(user, eq(user.id, project.userId))
		.where(and(eq(project.id, id), eq(project.deleted, false)))
		.groupBy(
			project.id,
			project.name,
			project.description,
			project.url,
			project.editorFileType,
			project.editorUrl,
			project.uploadedFileUrl,
			project.modelFile,
			project.submittedToAirtable,
			project.createdAt,
			project.updatedAt,
			project.status,
			user.id,
			user.name,
			user.slackId,
			user.trust,
			user.hackatimeTrust
		)
		.limit(1);

	if (!queriedProject) {
		throw error(404, { message: 'project not found' });
	}

	const devlogs = await db
		.select()
		.from(devlog)
		.where(and(eq(devlog.projectId, queriedProject.project.id), eq(devlog.deleted, false)))
		.orderBy(asc(devlog.createdAt));

	const [latestShip] = await db
		.select({ clubId: ship.clubId })
		.from(ship)
		.where(eq(ship.projectId, queriedProject.project.id))
		.orderBy(desc(ship.timestamp))
		.limit(1);

	const [queriedUser] = await db
		.select({
			id: user.id,
			idvToken: user.idvToken
		})
		.from(user)
		.where(eq(user.id, queriedProject.user.id))
		.limit(1);

	let userData;
	try {
		const token = decrypt(queriedUser.idvToken!);
		userData = await getUserData(token);
	} catch {
		userData = null;
	}
	const addresses = userData.addresses ?? [];
	const address = addresses.find((address: { primary: boolean }) => address.primary);

	return {
		project: queriedProject,
		devlogs,
		addressFound: address ? true : false,
		reviews: await getReviewHistory(id),
		filamentUsed: await getLatestPrintFilament(id),
		shippedForClub: latestShip?.clubId !== null && latestShip?.clubId !== undefined
	};
}

export const actions = {
	review: async ({ locals, request, params }) => {
		if (!locals.user) {
			throw error(500);
		}
		if (!locals.user.hasT2Review) {
			throw error(403, { message: 'oi get out' });
		}

		const id: number = parseInt(params.id);

		const [queriedProject] = await db
			.select({
				project: {
					id: project.id,
					name: project.name,
					description: project.description,
					createdAt: project.createdAt,
					status: project.status,

					url: project.url,
					editorFileType: project.editorFileType,
					editorUrl: project.editorUrl,
					uploadedFileUrl: project.uploadedFileUrl,
					submittedToAirtable: project.submittedToAirtable,
					doubleDippingWith: project.doubleDippingWith
				},
				user: {
					id: user.id,
					name: user.name,
					slackId: user.slackId,
					idvId: user.idvId,
					idvToken: user.idvToken,
					trust: user.trust,
					hackatimeTrust: user.hackatimeTrust,
					hasBasePrinter: user.hasBasePrinter,

					clay: user.clay,
					brick: user.brick,
					shopScore: user.shopScore
				},
				timeSpent: sql<number>`COALESCE(SUM(${devlog.timeSpent}), 0)`,
				devlogCount: sql<number>`COALESCE(COUNT(${devlog.id}), 0)`
			})
			.from(project)
			.leftJoin(devlog, and(eq(project.id, devlog.projectId), eq(devlog.deleted, false)))
			.leftJoin(user, eq(user.id, project.userId))
			.where(and(eq(project.id, id), eq(project.deleted, false)))
			.groupBy(
				project.id,
				project.name,
				project.description,
				project.createdAt,
				project.status,
				project.url,
				project.editorFileType,
				project.editorUrl,
				project.uploadedFileUrl,
				user.id,
				user.name,
				user.slackId,
				user.idvId,
				user.idvToken,
				user.trust,
				user.hackatimeTrust,
				user.hasBasePrinter,
				user.clay,
				user.brick,
				user.shopScore
			)
			.limit(1);

		if (!queriedProject) {
			return error(404, { message: 'project not found' });
		}

		if (queriedProject.user?.id === locals.user.id) {
			return error(403, { message: "you can't review your own project" });
		}

		const data = await request.formData();
		const notes = data.get('notes')?.toString();
		const feedback = data.get('feedback')?.toString();
		const shopScore = data.get('shopScore');
		const imageUrl = data.get('imageUrl');

		const imageUrlString =
			imageUrl && imageUrl.toString() ? sanitizeUrl(imageUrl.toString().trim()) : null;
		const imageUrlValid =
			imageUrlString &&
			imageUrlString.trim().length < 8000 &&
			isValidUrl(imageUrlString.trim()) &&
			imageUrlString !== 'about:blank';

		if (!imageUrlValid) {
			return fail(400, {
				invalidImageUrl: true
			});
		}

		if (notes === null || feedback === null) {
			return error(400);
		}

		if (
			!shopScore ||
			isNaN(parseFloat(shopScore.toString())) ||
			parseFloat(shopScore.toString()) < 0
		) {
			return error(400, { message: 'invalid market score' });
		}

		const parsedShopScore = parseFloat(shopScore.toString());

		const status: typeof project.status._.data | undefined = 'finalized';
		const statusMessage = 'finalised! :woah-dino:';

		const [latestShip] = await db
			.select({ clubId: ship.clubId })
			.from(ship)
			.where(eq(ship.projectId, id))
			.orderBy(desc(ship.timestamp))
			.limit(1);

		const isClubShip = latestShip?.clubId !== null && latestShip?.clubId !== undefined;

		if (airtableBase && !queriedProject.project.submittedToAirtable) {
			if (!queriedProject.user?.idvToken) {
				return fail(400, {
					message: 'IDV token revoked/expired, ask them to reauthenticate'
				});
			}

			let userData;

			try {
				const token = decrypt(queriedProject.user.idvToken);
				userData = await getUserData(token);
			} catch {
				return fail(400, {
					message: 'IDV token revoked/expired, ask them to reauthenticate'
				});
			}
			const { first_name, last_name, primary_email, birthday, addresses } = userData;

			const address = addresses.find((address: { primary: boolean }) => address.primary);

			const repoUrl =
				queriedProject.project.editorFileType === 'upload'
					? `${env.S3_PUBLIC_URL}/${queriedProject.project.uploadedFileUrl}`
					: queriedProject.project.editorFileType === 'url'
						? queriedProject.project.editorUrl
						: '';

			const justificationAppend = `Project has ${queriedProject.devlogCount} ${queriedProject.devlogCount == 1 ? 'journal' : 'journals'} over ${Math.floor(
				queriedProject.timeSpent / 60
			)}h ${queriedProject.timeSpent % 60}min, each one with a 3d model file to show progress.\nAll journals can be found here: https://construct.hackclub.com/dashboard/projects/${queriedProject.project.id}`;

			await airtableBase('tblBQ2aKCQanXJSaa').create({
				fld9BIrlDRnjVL6Ui: repoUrl ?? '',
				fldPrLiLa12h50Pfy: queriedProject.project.url ?? '',
				fldIFFkfSli8AFMbD: queriedProject.project.description ?? '',

				fldaQ63WIIhwzJkzv: first_name ?? '',
				fldrz5U1lHDLNgsIH: last_name ?? '',
				fldYCGOtjaGdTkmzR: primary_email ?? '',
				fldKVDqNLSfo4rI6z: birthday ?? '',
				fldDtPb8zPM4CZS2s: address?.line_1 ?? '',
				fldgduLK4ImVTE4Ro: address?.line_2 ?? '',
				fldQoWAVX33mOdLrz: address?.city ?? '',
				fldYeXjXlNueOhoLw: address?.state ?? '',
				fldSDMKS7YLgmAs07: address?.country ?? '',
				fld00PyO4JOklsDxj: address?.postal_code ?? '',

				fldoOwpxxFpwu49lF: queriedProject.timeSpent / 60,
				fldvLn9Rh9X9To51y: queriedProject.timeSpent / 60,
				fldkai7CLWixkJlc2: notes ? notes + '\n' + justificationAppend : justificationAppend,
				fldCUW9JyeauwmyLZ: [
					{
						url: imageUrlString
					}
					// eslint-disable-next-line @typescript-eslint/no-explicit-any
				] as any,
				fld9TiRu0JTKaqCbA: queriedProject.user?.name,
				fld1xMv37PLYw0MbZ: queriedProject.user?.idvId,
				fldoe0vNhq3NDzEUo: true,
				fldADmpBlSo84dNNM: false,
				fldTChAWwclLnySvi:
					queriedProject.project.doubleDippingWith === 'enclosure' ? 'Enclosure' : undefined, // Double dipping with
				fld8ErBRNDh8PZUwz: latestShip?.clubId ?? undefined // Club ID
			});

			const records = await airtableBase('tblwUPbRqbRBnQl7G')
				.select({
					maxRecords: 1,
					view: 'Grid view',
					filterByFormula: `{fldXbtQyDOFpWwGBQ} = ${queriedProject.user.id}`
				})
				.firstPage();

			if (records.length > 0) {
				const record = records[0];
				const verifiedShipCount = (record.get('Verified Ship Count') ?? 0) as number;

				await airtableBase('tblwUPbRqbRBnQl7G').update([
					{
						id: record.id,
						fields: {
							fld1Sssrs7K69cN0i: verifiedShipCount + 1
						}
					}
				]);
			}

			if (env.PXL_API_KEY) {
				// typescript can't do basic maths and concatenates two items of
				// type number together so we multiply by 1
				const number_to_add = queriedProject.timeSpent * 1 + 200 * 1;

				await fetch('https://pxl.hackclub.com/api/pixels/give', {
					method: 'POST',
					headers: {
						Authorization: `Bearer ${env.PXL_API_KEY}`,
						'Content-Type': 'application/json'
					},
					body: JSON.stringify({
						email: primary_email,
						number_to_add
					})
				});
			}
		}

		const firstReview = queriedProject.project.status === 'printed';

		const moved = await db
			.update(project)
			.set({
				status,
				submittedToAirtable: true
			})
			.where(
				firstReview ? and(eq(project.id, id), eq(project.status, 'printed')) : eq(project.id, id)
			)
			.returning({ id: project.id });

		if (firstReview && !moved.length) {
			return error(409, { message: 'project was already reviewed' });
		}

		await db.insert(t2Review).values({
			projectId: id,
			userId: locals.user.id,
			notes,
			image: imageUrlString,
			feedback,
			shopScore: parsedShopScore
		});

		if (firstReview) {
			// Clay payout for reviewer
			await db
				.update(user)
				.set({
					clay: sql`${user.clay} + ${T2_PAYOUT_CLAY}`
				})
				.where(eq(user.id, locals.user.id));
		}

		if (queriedProject.user) {
			if (firstReview && !isClubShip) {
				const payouts = calculatePayouts(
					queriedProject.timeSpent,
					await getLatestPrintFilament(id),
					parsedShopScore,
					queriedProject.user.hasBasePrinter,
					queriedProject.project.createdAt
				);

				await db
					.update(user)
					.set({
						clay: sql`${user.clay} + ${payouts.clay ?? 0}`,
						brick: sql`${user.brick} + ${payouts.bricks ?? 0}`,
						shopScore: sql`${user.shopScore} + ${payouts.shopScore}`
					})
					.where(eq(user.id, queriedProject.user.id));
			}
			if (queriedProject.user && queriedProject.project.status === 'printed') {
				const feedbackText = feedback ? `\n\nHere's what they said:\n${feedback}` : '';

				await sendSlackDM(
					queriedProject.user.slackId,
					`Your project <https://construct.hackclub.com/dashboard/projects/${queriedProject.project.id}|${queriedProject.project.name}> has been ${statusMessage}${feedbackText}`
				);
			}

			return redirect(302, '/dashboard/admin/ysws-review');
		}
	},

	override: async ({ locals, request, params }) => {
		if (!locals.user) {
			throw error(500);
		}
		if (!locals.user.hasT2Review) {
			throw error(403, { message: 'oi get out' });
		}

		const id: number = parseInt(params.id);

		const data = await request.formData();
		const devlogId = data.get('devlogId');
		const timeSpent = data.get('minutes');

		if (!devlogId || isNaN(parseInt(devlogId.toString()))) {
			return error(400, { message: 'invalid devlog id' });
		}

		const parsedDevlogId = parseInt(devlogId.toString());

		if (!timeSpent || isNaN(parseInt(timeSpent.toString())) || parseInt(timeSpent.toString()) < 0) {
			return error(400, { message: 'invalid time spent' });
		}

		const parsedTimeSpent = parseInt(timeSpent.toString());

		const [queriedDevlog] = await db
			.select({ id: devlog.id, userId: devlog.userId })
			.from(devlog)
			.where(
				and(eq(devlog.deleted, false), eq(devlog.projectId, id), eq(devlog.id, parsedDevlogId))
			)
			.limit(1);

		if (!queriedDevlog) {
			return error(404, { message: 'devlog not found' });
		}

		if (queriedDevlog.userId === locals.user.id) {
			return error(403, { message: "you can't override your own devlog" });
		}

		await db
			.update(devlog)
			.set({
				timeSpent: parsedTimeSpent
			})
			.where(
				and(eq(devlog.deleted, false), eq(devlog.projectId, id), eq(devlog.id, parsedDevlogId))
			);

		return { success: true };
	}
} satisfies Actions;

async function getLatestPrintFilament(id: number) {
	const [queriedReview] = await db
		.select({
			filament: legionReview.filamentUsed
		})
		.from(legionReview)
		.where(and(eq(legionReview.projectId, id), eq(legionReview.action, 'print')))
		.orderBy(desc(legionReview.timestamp))
		.limit(1);

	return queriedReview?.filament ?? 0;
}
