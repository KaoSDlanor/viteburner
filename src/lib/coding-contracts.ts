import { NS } from '@ns';
import { knownServers } from './expansion';
import { FunctionType, log } from './logs';

const CODING_CONTRACTS_DEBOUNCE_INTERVAL = 10_000;

export const detectedCodingContracts = new Set<string>();

function checkForCodingContacts(ns: NS) {
	for (const serverName of knownServers) {
		const fileNames = ns.ls(serverName, '.cct');
		for (const fileName of fileNames) {
			const path = `${serverName}/${fileName}`;
			if (detectedCodingContracts.has(path)) continue;
			detectedCodingContracts.add(path);
			log(`Found coding contract ${path}`, [serverName], [FunctionType.CodingContract]);
		}
	}
}

export function reset() {
	detectedCodingContracts.clear();
}

let lastCheckTime = 0;
export function execute(ns: NS) {
	if (lastCheckTime + CODING_CONTRACTS_DEBOUNCE_INTERVAL > Date.now()) return;
	lastCheckTime = Date.now();
	checkForCodingContacts(ns);
}
