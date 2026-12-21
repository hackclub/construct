<script lang="ts">
	import { page } from '$app/state';
</script>

<div
	class="mt-40 flex w-full flex-col items-center justify-center gap-1 px-10 text-center md:mt-24 lg:mt-16"
>
	<p>oh no!!!</p>
	<h1 class="font-hero text-2xl">Error {page.status}</h1>
	<p class="text-lg font-medium">{page.error?.message}</p>
	<img
		src="https://cdn.hackclub.com/019c7dd3-f8bd-718a-b27b-25fa64b0eb53/tysonscat.jpg"
		class="mt-2"
		alt={`error ${page.status}`}
	/>
	<a href="/" class="mt-10 underline">Go back home</a>
</div>
