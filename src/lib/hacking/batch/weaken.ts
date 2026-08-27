import { BasicHGWOptions, NS } from '@ns';

export async function main(ns: NS) {
	const [targetServer, startTime] = ns.args;

	if (targetServer == null || typeof targetServer !== 'string') {
		throw new Error(`Invalid target server ${targetServer}`);
	}

	const options: BasicHGWOptions = {};
	if (startTime != null) {
		if (typeof startTime !== 'number') {
			throw new Error(`Invalid startTime ${startTime}`);
		}
		options.additionalMsec = Math.max(0, startTime - Date.now());
	}
	return await ns.weaken(targetServer, options);
}
