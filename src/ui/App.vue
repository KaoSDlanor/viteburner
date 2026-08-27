<template>
	<Window>
		<div class="App__container">
			<Tabs :tabs="['config', 'logs', 'servers']">
				<template #config>
					<Config />
				</template>
				<template #logs>
					<LogHistory class="App__log-history" :relevant-servers="['*']" :relevant-functions="['*']" />
				</template>
				<template #servers>
					<Servers />
				</template>
			</Tabs>
		</div>
	</Window>
</template>

<style lang="css">
.App__container {
	max-height: 100%;
	max-width: 100%;

	display: grid;
	grid-template-columns: minmax(0, 1fr);
	grid-template-rows: auto minmax(0, 1fr);
}

#root > .MuiBox-root {
	margin-bottom: 10px;
}
</style>

<script setup lang="ts">
import Window from './components/Window.vue';
import Tabs from './components/Tabs.vue';
import Config from './views/Config.vue';
import LogHistory from './views/LogHistory.vue';
import Servers from './views/Servers.vue';
</script>
