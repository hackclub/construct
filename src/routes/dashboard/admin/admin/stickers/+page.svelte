<script lang="ts">
	import { enhance } from '$app/forms';
	import Head from '$lib/components/Head.svelte';
	import relativeDate from 'tiny-relative-date';

	let { data, form } = $props();

	let userSearch = $state('');

	let filteredUsers = $derived(
		data.users.filter((user) => user.name?.toLowerCase().includes(userSearch.toLowerCase()))
	);

	let formPending = $state(false);
</script>

<Head title="Stickers/keyrings" />

<div class="flex h-full flex-col">
	<div class="mt-5 flex flex-row">
		<h1 class="mb-3 grow font-hero text-3xl font-medium">Stickers/keyrings</h1>
	</div>

	<form
		action="?/fulfil"
		method="POST"
		class="mb-3"
		use:enhance={() => {
			formPending = true;
			return async ({ update }) => {
				await update();
				formPending = false;
				document.getElementById('id-input')!.focus();
			};
		}}
	>
		<div class="flex flex-row gap-3">
			<label class="flex grow flex-col">
				<input
					type="number"
					name="id"
					id="id-input"
					class="themed-input"
					placeholder="User ID"
					required
				/>
			</label>
			<div class="flex flex-col justify-center">
				<button type="submit" class="button md primary" disabled={formPending}>
					Mark fulfilled
				</button>
			</div>
		</div>
		{#if form?.alreadyFulfilled}
			<p class="mt-1.5 text-sm">
				Already fulfilled, go to <a href={`stickers/${form.id}`} class="underline">
					fulfillment page
				</a>
			</p>
		{/if}
		{#if form?.userNotFound}
			<p class="mt-1.5 text-sm">User not found</p>
		{/if}
		{#if form?.fulfilled}
			<p class="mt-1.5 text-sm">
				Fulfilled <a href={`stickers/${form.id}`} class="underline">user</a>
			</p>
		{/if}
	</form>

	<p class="mb-2 text-lg">Showing {filteredUsers.length} users</p>

	<input class="themed-box mb-3 w-full p-2" placeholder="Search users..." bind:value={userSearch} />

	{#if filteredUsers.length == 0}
		<div class="flex grow items-center justify-center">
			<div>
				<p class="themed-box p-3 shadow-lg/20">
					No users found matching the filter <img
						src="https://cdn.hackclub.com/019d1090-6521-7123-9834-65baa89d29d0/image.png"
						alt="heavysob"
						class="inline h-5.5"
					/>
				</p>
			</div>
		</div>
	{:else}
		<div class="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3">
			{#each filteredUsers as user}
				<div
					class="themed-box relative flex flex-col p-3 shadow-lg/20 transition-all hover:scale-102"
				>
					<a class="absolute inset-0 z-1" href={`stickers/${user.id}`} aria-label="user"> </a>
					<h1 class="flex flex-row gap-1 text-xl font-semibold">
						<span class="grow truncate">{user.name}</span>
					</h1>
					<code>
						{user.slackId}
					</code>
					<div class="flex flex-row gap-1">
						<p>Project created</p>
						<abbr title={`${user.projectCreatedAt.toUTCString()}`} class="relative z-2">
							{relativeDate(user.projectCreatedAt)}
						</abbr>
					</div>
					<p>
						{Math.round(user.clay * 10) / 10} clay, {Math.round(user.brick * 10) / 10} brick, {Math.round(
							user.shopScore * 10
						) / 10} market
					</p>
				</div>
			{/each}
		</div>
	{/if}
</div>
