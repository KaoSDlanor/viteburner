<template>
	<div class="Tabs__container">
		<div class="Tabs__selector">
			<button
				class="Tabs__tab"
				:class="activeTab === tabName ? 'Tabs__active-tab' : null"
				v-for="tabName in tabs"
				:key="tabName"
				@pointerdown="activeTab = tabName"
			>
				<slot :name="`tab-${tabName}`">{{ tabName }}</slot>
			</button>
		</div>
		<template v-for="tabName in tabs" :key="tabName">
			<div class="Tabs__body" v-show="activeTab === tabName">
				<slot :name="tabName" />
			</div>
		</template>
	</div>
</template>

<style lang="css">
.Tabs__container {
	display: grid;
	grid-template-columns: minmax(0, 1fr);
	grid-template-rows: auto minmax(0, 1fr);
}

.Tabs__selector {
	display: flex;
	flex-direction: row;
}

.Tabs__active-tab {
	outline: 1px solid rebeccapurple;
}
</style>

<script setup lang="ts">
import { KeepAlive, ref } from 'vue';

const props = defineProps<{
	tabs: string[];
}>();

const activeTab = ref<string>(props.tabs[0]);
</script>
