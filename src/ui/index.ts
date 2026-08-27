import { createApp } from 'vue';
import App from './App.vue';
import type { NS } from '@ns';
import { main as runBackend } from '../backend.js';

export async function main(ns: NS) {
	const app = createApp(App);
	const rootElement = document.createElement('div');
	const styleElement = document.createElement('style');
	styleElement.innerHTML = ns.read('/style.css');

	try {
		document.body.appendChild(rootElement);
		app.mount(rootElement);
		rootElement.appendChild(styleElement);

		await runBackend(ns);
	} finally {
		app.unmount();
		rootElement.remove();
	}
}
