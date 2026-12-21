<script lang="ts">
	import { enhance } from '$app/forms';
	import ChecklistItem from '$lib/components/ChecklistItem.svelte';
	import Head from '$lib/components/Head.svelte';
	import Project from '$lib/components/Project.svelte';
	import { calculateCurrencyPayout, calculateMinutes } from '$lib/currency';
	import { END_DATE } from '$lib/defs';
	import { MAX_UPLOAD_SIZE } from '../config';
	import type { PageProps } from './$types';
	import { Ship, SquarePen } from '@lucide/svelte';

	let { data, form }: PageProps = $props();

	let formPending = $state(false);

	let printablesUrl = $state(data.project.url);
	let editorUrl = $state(data.project.editorUrl);
	let editorUploadFile = $state(null);
	let modelFile = $state(null);
	let submitAsClub = $state(
		END_DATE <= new Date() &&
			(data.project.status === 'building' || data.lastIsClubsShip) &&
			data.clubMembership
			? true
			: false
	);

	let hasEditorFile = $derived((editorUrl || editorUploadFile) && !(editorUrl && editorUploadFile));

	let filamentUse = $state(50);
	let payoutEstimate = $derived.by(() =>
		calculateCurrencyPayout(
			calculateMinutes(data.project.timeSpent, filamentUse),
			data.user.hasBasePrinter,
			data.project.createdAt
		)
	);
</script>

<Head title="Ship project" />

<h1 class="mt-5 mb-3 font-hero text-2xl font-medium">Ship project</h1>

{#if END_DATE <= new Date() && data.project.status == 'building'}
	<div
		class="mt-3 mb-3 flex flex-col gap-0.5 rounded-lg border-3 border-primary-700 bg-primary-900 p-3"
	>
		<h2 class="text-xl font-bold text-primary-400">New non-clubs submissions are now closed!</h2>
		<p>
			Construct has ended for non-clubs projects. The market is still open and you can re-ship
			rejected projects, however you can't ship new projects.
		</p>
		<p class="mt-1">You can still ship new projects as normal for clubs.</p>
	</div>
{/if}

<Project
	id={data.project.id}
	name={data.project.name}
	description={data.project.description}
	url={data.project.url}
	editorFileType={data.project.editorFileType}
	editorUrl={data.project.editorUrl}
	uploadedFileUrl={data.project.uploadedFileUrl}
	timeSpent={data.project.timeSpent}
	createdAt={data.project.createdAt}
	status={data.project.status}
	clickable={false}
/>
<div class="mt-3 flex flex-row">
	<a href="edit" class="button sm primary">
		<SquarePen />
		Edit
	</a>
</div>

<form
	method="POST"
	class="mt-3 flex flex-col gap-1"
	enctype="multipart/form-data"
	use:enhance={() => {
		formPending = true;
		return async ({ update }) => {
			await update({ reset: false });
			formPending = false;
		};
	}}
>
	<div>
		<label class="flex flex-col gap-1">
			<span>Printables URL</span>
			<input
				type="text"
				name="printables_url"
				placeholder="https://www.printables.com/model/244385-flying-orpheus"
				bind:value={printablesUrl}
				class={`themed-input-on-box ${form?.invalid_printables_url || form?.invalid_license ? 'border-primary-500' : ''}`}
			/>
		</label>
		<div class="mt-1 text-primary-500">
			{#if form?.invalid_printables_url}
				<p class="text-sm">Invalid Printables URL</p>
			{:else if form?.invalid_license}
				<p class="text-sm">
					License not allowed, see below! You don't want Orpheus chasing you, do you?
				</p>
			{/if}
		</div>
	</div>

	<div class="mt-2">
		<p>Editor file <span class="opacity-50">(provide a link or upload a file)</span></p>

		<div class="themed-box mt-1 p-3">
			<div>
				<label class="flex flex-col gap-1">
					<input
						type="text"
						name="editor_url"
						placeholder="https://cad.onshape.com/documents/14f82e23135e1e8bfe2305e0/w/28766465f00bd1d2079ae445/e/1d112b7ff9c457c1556814fd"
						bind:value={editorUrl}
						class="themed-input-on-box"
					/>
				</label>
				{#if form?.invalid_editor_url}
					<p class="mt-1 text-sm">Invalid URL</p>
				{/if}
			</div>

			<p class="mt-1 text-sm">or <span class="opacity-50">(but not both)</span></p>

			<div>
				<div class="mt-1 flex flex-row gap-2">
					<label class="flex grow flex-col gap-1">
						<input
							type="file"
							name="editor_file"
							bind:value={editorUploadFile}
							class="themed-input-on-box p-1 focus:outline-1"
						/>
					</label>
					<div>
						<button
							class="h-full cursor-pointer rounded-lg bg-primary-800 px-2 outline-primary-50 hover:bg-primary-700 hover:outline-3 focus:outline-3"
							onclick={() => {
								editorUploadFile = null;
							}}
						>
							Clear
						</button>
					</div>
				</div>
				<div class="mt-1">
					{#if form?.invalid_editor_file}
						<p class="text-sm">
							Invalid file, must be under {MAX_UPLOAD_SIZE / 1024 / 1024} MiB. Provide a link instead!
						</p>
					{:else}
						<p class="text-sm opacity-50">
							e.g. orpheus.f3d, monkey.blend (must be under {MAX_UPLOAD_SIZE / 1024 / 1024} MiB). Make
							sure to use a format that preserves timeline if your editor supports that!
						</p>
					{/if}
				</div>
			</div>
		</div>
	</div>

	<label class="mt-2 flex grow flex-col gap-1">
		<p>
			3D model <span class="opacity-50">(for previews)</span>
		</p>
		<input
			type="file"
			name="model_file"
			accept=".3mf"
			bind:value={modelFile}
			class="themed-input-on-box p-1"
		/>
		{#if form?.invalid_model_file}
			<p class="mt-0.5 text-sm">
				Invalid file, must be a 3MF file under {MAX_UPLOAD_SIZE / 1024 / 1024} MiB
			</p>
		{:else}
			<p class="mt-0.5 text-sm opacity-50">
				Must be a 3MF file under {MAX_UPLOAD_SIZE / 1024 / 1024} MiB
			</p>
		{/if}
	</label>

	{#if data.clubMembership}
		<div class="mt-1">
			<p class="mb-1 font-bold">Submit as</p>
			<div class="themed-box flex flex-col gap-2 p-3">
				<label
					class="flex items-center gap-2"
					class:opacity-50={END_DATE <= new Date() &&
						(data.project.status === 'building' || data.lastIsClubsShip)}
					class:cursor-pointer={!(
						END_DATE <= new Date() &&
						(data.project.status === 'building' || data.lastIsClubsShip)
					)}
					class:cursor-not-allowed={END_DATE <= new Date() &&
						(data.project.status === 'building' || data.lastIsClubsShip)}
				>
					<input
						type="radio"
						name="submission_type"
						value="individual"
						checked={!submitAsClub}
						onchange={() => (submitAsClub = false)}
						disabled={END_DATE <= new Date() &&
							(data.project.status === 'building' || data.lastIsClubsShip)}
						class="radio"
					/>
					<span>Individual submission</span>
				</label>
				<label class="flex cursor-pointer items-center gap-2">
					<input
						type="radio"
						name="submission_type"
						value="club"
						checked={submitAsClub}
						onchange={() => (submitAsClub = true)}
						class="radio"
					/>
					<span>Submit as {data.clubMembership.clubName}</span>
				</label>
				{#if submitAsClub}
					<p class="text-sm opacity-80">
						This project's hours will count toward your club's total.
					</p>
				{/if}
			</div>
		</div>
		<input type="hidden" name="submit_as_club" value={submitAsClub ? 'true' : 'false'} />
	{/if}

	<label class="mt-2 flex grow flex-col gap-1">
		<p>Double dipping with</p>
		<select class="themed-input-on-box text-sm" name="doubledip" required>
			<option disabled selected>Select YSWS</option>
			<option value="none">None</option>
			<option value="enclosure">Enclosure</option>
		</select>
		<p class="mt-0.5 text-sm opacity-50">
			Are you submitting this project to any other YSWSes? You can only double dip with YSWSes in
			this list. Select "None" if you're only shipping this to Construct.
		</p>
	</label>

	<div class="mt-3">
		<h2 class="mb-1 text-xl font-bold">Requirements</h2>
		<ChecklistItem completed={data.project.timeSpent >= 60}>
			At least 60 minutes spent
		</ChecklistItem>
		<ChecklistItem completed={data.project.devlogCount >= 2}>At least 2 journal logs</ChecklistItem>
		<ChecklistItem completed={data.project.description != ''}>
			Project has a description
		</ChecklistItem>
		<ChecklistItem completed={printablesUrl}>Project has a Printables URL</ChecklistItem>
		<ChecklistItem completed={hasEditorFile}>
			Project has an editor file or URL
			{#if editorUrl && editorUploadFile}
				<span class="opacity-50">(you can't have both at the same time, silly!)</span>
			{/if}
		</ChecklistItem>
		<ChecklistItem completed={modelFile}>Project has a 3D model</ChecklistItem>

		<p class="mt-1">
			Make sure that your project has a license that <span class="font-bold">allows remixes</span>
			and <span class="font-bold">meets the open definition</span> or Orpheus will come after you with
			a stick. I'd recommend using CC-BY-SA!
		</p>
	</div>
	<div class="mb-1">
		{#if data.project.timeSpent >= 60 && data.project.description != '' && data.project.url != ''}
			{#if !submitAsClub && END_DATE <= new Date() && data.project.status === 'building'}
				<p class="text-red-400">Non-clubs submissions are now closed!</p>
			{:else}
				<p class="text-primary-300">
					Are you sure you want to ship "{data.project.name}"?
					<span class="font-bold">You won't be able to edit it or journal again</span> unless it gets
					rejected.
				</p>
			{/if}
		{/if}
	</div>
	<div class="flex flex-row gap-2">
		<div>
			<a href="./" class="button sm primary">Cancel</a>
		</div>
		<button
			type="submit"
			class="button sm orange"
			disabled={formPending ||
				data.project.timeSpent < 60 ||
				data.project.devlogCount < 2 ||
				data.project.description == '' ||
				!printablesUrl ||
				!hasEditorFile ||
				!modelFile ||
				(END_DATE <= new Date() &&
					!submitAsClub &&
					(data.project.status === 'building' || data.lastIsClubsShip))}
		>
			<Ship />
			Ship
		</button>
	</div>
</form>

{#if data.project.timeSpent >= 60}
	<div class="mt-3 mb-5">
		<h2 class="mb-2 text-xl font-bold">{submitAsClub ? 'Filament usage' : 'Estimate payout'}</h2>
		<div class="themed-box p-3">
			<label class="flex flex-col gap-1">
				<span>
					Filament usage <span class="opacity-50">
						(grams, enter 0 if you're printing this yourself)
					</span>
				</span>
				<input
					type="number"
					min="0"
					step="0.1"
					placeholder="50"
					bind:value={filamentUse}
					class="themed-input-on-box"
				/>
			</label>
			{#if submitAsClub}
				<p class="mt-2 opacity-80">Club submissions do not receive personal currency rewards.</p>
			{:else}
				<p class="mt-2">
					You'll get <span class="font-bold">
						{payoutEstimate.clay
							? Math.round(payoutEstimate.clay * 10) / 10 + ' clay'
							: Math.round((payoutEstimate.bricks ?? 0) * 10) / 10 + ' bricks'}
					</span>
				</p>
				<p>
					This is just an estimate, not a guarantee - your journal time might be adjusted after
					review.
				</p>
			{/if}
		</div>
	</div>
{:else}
	<div class="h-5"></div>
{/if}
