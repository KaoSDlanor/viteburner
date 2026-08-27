import { NS } from '@ns';

export async function main(ns: NS) {
	ns.ramOverride(ns.getServerMaxRam() - ns.getServerUsedRam());

	let userDisplay = 'Enter command';
	while (true) {
		const input = await ns.prompt(userDisplay, { type: 'text' });
		if (!input || typeof input !== 'string') break;
		try {
			userDisplay = JSON.stringify(await eval(input), null, 2);
		} catch (err) {
			userDisplay = String(err);
		}
	}
}
