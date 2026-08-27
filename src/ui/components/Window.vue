<template>
	<div
		class="Window__container"
		:style="{
			'--_window-position-x': position.x,
			'--_window-position-y': position.y,
			'--_window-size-width': size?.width,
			'--_window-size-height': size?.height,
		}"
	>
		<div class="Window__header">
			<div class="Window__title">
				<slot name="title"> Title </slot>
			</div>
			<div class="Window__actions">
				<slot name="actions" />
				<Toggle v-model="rolledUp">
					<template #enabledLabel>V</template>
					<template #disabledLabel>^</template>
				</Toggle>
			</div>
		</div>
		<div class="Window__body" v-show="!rolledUp">
			<slot />
		</div>
	</div>
</template>

<style lang="css">
.Window__container {
	position: fixed;
	box-sizing: border-box;
	left: var(--_window-position-x);
	top: var(--_window-position-y);
	width: calc(var(--_window-size-width) * 1px);
	height: calc(var(--_window-size-height) * 1px);

	display: grid;
	grid-template-columns: minmax(0, 1fr);
	grid-template-rows: auto minmax(0, 1fr);

	background: var(--bb-theme-backgroundprimary);
	font-family: monospace;
	color: var(--bb-theme-primarylight);
	border: 1px solid rgb(68, 68, 68);
	z-index: 10000;
}

.Window__header {
	display: flex;
	flex-direction: row;
	flex-wrap: nowrap;

	border-bottom: inherit;
	font-size: 150%;
	line-height: 1.5;
}

.Window__title {
	margin-right: auto;
}

.Window__actions {
	margin-left: 0.5em;
	display: flex;
	flex-direction: row;
	flex-wrap: nowrap;
}

.Window__body {
	contain: content;
}
</style>

<script setup lang="ts">
import Toggle from './Toggle.vue';

const rolledUp = defineModel('rolledUp', { type: Boolean, required: false });

type Position = {
	x: number;
	y: number;
};
const position = defineModel<Position>('position', { required: false, default: () => ({ x: 0, y: 0 }) });

type Size = {
	width: number;
	height: number;
};
const size = defineModel<Size>('size', { required: false });
</script>
