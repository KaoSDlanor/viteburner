<template>
	<div class="Servers__container">
		{{ servers.length }} servers found
		<div
			class="Servers__server"
			:class="{
				Servers__hackable: hackableServers.includes(server.hostname),
			}"
			v-for="server in servers"
			:key="server.hostname"
		>
			{{ server.hostname }} ${{ server.moneyMax.toFixed(2) }}
			{{ Math.floor((Math.max(endTimes[server.hostname] ?? 0, now) - now) / 1000) }}s
		</div>
	</div>
</template>

<style lang="css">
.Servers__container {
	display: flex;
	flex-direction: column;
	flex-wrap: nowrap;
	overflow: auto;
}

.servers__server {
	color: red;
	&.Servers__hackable {
		color: green;
	}
}
</style>

<script setup lang="ts">
import { queueTask } from '@/backend';
import { hackableServers as _hackableServers } from '@/lib/expansion';
import { evaluateServers } from '@/lib/hacking';
import { BATCH_END_TIMES } from '@/lib/hacking/batch';
import { Player } from '@ns';
import { onMounted, onUnmounted, ref } from 'vue';

const endTimes = ref({} as Record<string, number>);
const hackableServers = ref([] as string[]);
const servers = ref([] as ReturnType<typeof evaluateServers>);

const POLL_INTERVAL = 10_000;
let pollTimer: ReturnType<typeof setTimeout> | null = null;
const poll = async () => {
	if (!mounted) return;
	if (pollTimer) {
		clearTimeout(pollTimer);
		pollTimer = null;
	}
	try {
		await queueTask(async (ns) => {
			endTimes.value = { ...BATCH_END_TIMES };
			hackableServers.value = Array.from(_hackableServers);
			servers.value = evaluateServers(ns);
		});
	} finally {
		pollTimer = setTimeout(poll, POLL_INTERVAL);
	}
};

const now = ref(Date.now());
let nowTimer: ReturnType<typeof setInterval> | null = null;

let mounted = false;
onMounted(() => {
	mounted = true;
	poll();
	nowTimer = setInterval(() => now.value = Date.now(), 500);
});
onUnmounted(() => {
	mounted = false;
	if (pollTimer) {
		clearTimeout(pollTimer);
		pollTimer = null;
		if (nowTimer != null ) {
			clearInterval(nowTimer);
			nowTimer = null;
		}
	}
});
</script>
