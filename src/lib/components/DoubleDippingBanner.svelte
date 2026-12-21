<script lang="ts">
	let { ysws, reviewMessage = false } = $props();
</script>

{#if ysws === 'enclosure'}
	<div class="enclosure-bg rounded-lg p-3 shadow-xl">
		<p class="font-medium">
			Also submitted to <a
				href="https://enclosure.hackclub.com"
				class="underline transition-opacity hover:opacity-70"
			>
				Enclosure
			</a>!
		</p>
		{#if reviewMessage}
			<p class="font-bold">
				Don't review/print this project unless you're an Enclosure org/reviewer
			</p>
		{/if}
	</div>
{/if}
