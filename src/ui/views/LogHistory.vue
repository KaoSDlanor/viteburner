<template>
	<div class="LogHistory__container">
		<div v-for="message, index in currentLogs" :key="index">{{ message }}</div>
	</div>
</template>

<style lang="css">
	.LogHistory__container {
		overflow: auto;
		font-family: monospace;
		white-space: pre-wrap;
	}
</style>

<script setup lang="ts">
	import { ref, watch } from 'vue';
	import { FunctionType, addListener as onLogged, recordLog } from '../../lib/logs';

	const props = defineProps<{
		relevantServers: string[],
		relevantFunctions: (FunctionType | "*")[]
	}>();

	const currentLogs = ref<string[]>([]);

	let cancelListener = () => {};
	watch([() => props.relevantServers, () => props.relevantFunctions], () => {
		cancelListener();
		cancelListener = onLogged((message) => {
			recordLog(message, currentLogs.value);
		}, props.relevantServers, props.relevantFunctions);
	}, { deep: true, immediate: true });
</script>