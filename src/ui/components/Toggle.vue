<template>
	<label class="Toggle__container">
		<slot />
		<button class="Toggle__button" @pointerdown="modelValue = !modelValue">
			<slot v-if="modelValue" name="enabledLabel">On</slot>
			<slot v-else name="disabledLabel">Off</slot>
		</button>
	</label>
</template>

<script setup lang="ts">
	const modelValue = defineModel<boolean>();
</script>