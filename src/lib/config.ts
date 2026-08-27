import { ref } from 'vue';
import { BatchFocus } from './hacking/batch';

export const config = ref({
	gang: {
		spendMoney: true,
		expandTerritory: true,
	},
	serverProvisioning: {
		enabled: false,
		minimumRam: 32,
		maximumRam: Infinity,
	},
	hacknet: {
		spendMoney: false,
		sellHashes: false,
		runScripts: false,
	},
	hacking: {
		focus: BatchFocus.Money,
	},
});
