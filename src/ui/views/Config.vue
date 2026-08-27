<template>
	<div class="Config__container">
		<h2>Hacking</h2>
		<Toggle v-model="config.serverProvisioning.enabled"> Purchase servers </Toggle>
		<Toggle
			:model-value="config.hacking.focus === BatchFocus.Exp"
			@update:model-value="config.hacking.focus = $event ? BatchFocus.Exp : BatchFocus.Money"
		>
			focus exp
		</Toggle>
		<h2>Gang</h2>
		<Toggle v-model="config.gang.spendMoney"> Purchase equipment </Toggle>
		<Toggle v-model="config.gang.expandTerritory"> Employ territory warfare </Toggle>
		<h2>Hacknet</h2>
		<Toggle v-model="config.hacknet.spendMoney"> Auto expand </Toggle>
		<Toggle v-model="config.hacknet.sellHashes"> Sell hashes </Toggle>
		<Toggle v-model="config.hacknet.runScripts"> Run scripts on hacknet servers </Toggle>
	</div>
</template>

<style lang="css">
.Config__container {
	display: grid;
	grid-template-columns: auto auto;
	grid-auto-rows: auto;

	> .Toggle__container {
		grid-column: span 2;
		display: grid;
		grid-template-columns: subgrid;
	}
}
</style>

<script setup lang="ts">
import { config } from '@/lib/config';
import { BatchFocus } from '@/lib/hacking/batch';
import Toggle from '../components/Toggle.vue';
</script>
