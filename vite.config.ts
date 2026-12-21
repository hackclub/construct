import { sentrySvelteKit } from '@sentry/sveltekit/vite';
import tailwindcss from '@tailwindcss/vite';
import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		sentrySvelteKit({
			adapter: 'node',
			org: 'hack-club',
			project: 'construct',
			authToken: process.env.SENTRY_AUTH_TOKEN
		}),
		tailwindcss(),
		sveltekit({
			preprocess: vitePreprocess(),
			adapter: adapter(),
			alias: { $lib: 'src/lib' }
		})
	],
	ssr: {
		// leave pg to be required at runtime by Node
		external: ['pg']
	},
	build: {
		rollupOptions: {
			// also treat any pg/* imports as external during rollup
			external: [/^pg(\/|$)/]
		}
	},
	server: {
		host: true,
		// allowedHosts: ['cb7487613e18.ngrok-free.app'],
		port: 5173,
		strictPort: true,
		watch: {
			usePolling: true
		},
		hmr: {
			clientPort: 5173,
			host: 'localhost'
		}
	}
});
