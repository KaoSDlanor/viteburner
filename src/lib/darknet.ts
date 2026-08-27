import type { DarknetResult, DarknetServerDetails, NS } from '@ns';

const pwnedServers = new Set<string>();

export enum ServerModel {
	FreshInstall = 'FreshInstall_1.0',
	DeskMemo = 'DeskMemo_3.1',
}

async function withRetry<R extends DarknetResult>(ns: NS, cb: () => Promise<R>) {
	while (true) {
		const result = await cb();
		if (result.success) return result;
		if (result.code === ns.enums.DarknetResponseCode.RequestTimeOut) continue;
		return result;
	}
}

async function getSession(
	ns: NS,
	hostname: string,
	serverDetails: DarknetServerDetails,
): ReturnType<NS['dnet']['authenticate']> {
	if (serverDetails.passwordLength === 0) return await withRetry(ns, async () => ns.dnet.authenticate(hostname, ''));

	const model = serverDetails.modelId as ServerModel;

	switch (model) {
		case ServerModel.FreshInstall: {
			if (serverDetails.passwordFormat === 'numeric') {
				const zeroResult = await withRetry(ns, async () =>
					ns.dnet.authenticate(hostname, '0'.repeat(serverDetails.passwordLength)),
				);
				if (zeroResult.success) return zeroResult;

				const countResult = await withRetry(ns, async () =>
					ns.dnet.authenticate(
						hostname,
						Array.from({ length: serverDetails.passwordLength })
							.map((_, index) => index + 1)
							.join(''),
					),
				);
				if (countResult.success) return countResult;
			} else {
				if (serverDetails.passwordLength === 5) {
					const adminResult = await withRetry(ns, async () => ns.dnet.authenticate(hostname, 'admin'));
					if (adminResult.success) return adminResult;
				} else if (serverDetails.passwordLength === 8) {
					const authResult = await withRetry(ns, async () => ns.dnet.authenticate(hostname, 'password'));
					if (authResult.success) return authResult;
				}
			}
			ns.print(
				`Failed to authenticate on ${hostname} (${model}). format: ${serverDetails.passwordFormat} length: ${serverDetails.passwordLength} hint: ${serverDetails.passwordHint}`,
			);
			break;
		}
		case ServerModel.DeskMemo: {
			const [, password] = /The key is (.+)/.exec(serverDetails.passwordHint) ?? [];
			if (!password) break;
			const authResult = await withRetry(ns, async () => ns.dnet.authenticate(hostname, password));
			if (authResult.success) return authResult;
			break;
		}
		default: {
			const heartbleed = await withRetry(ns, async () => ns.dnet.heartbleed(hostname));
			ns.print(`Please implement a password evaluator for ${model satisfies never} servers`);
			ns.print(`Format: ${serverDetails.passwordFormat}`);
			ns.print(`Length: ${serverDetails.passwordLength}`);
			ns.print(`Hint: ${serverDetails.passwordHint}`);
			ns.print(`Heartbleed: \n${heartbleed.logs.join('\n')}`);
		}
	}

	return {
		success: false,
		code: ns.enums.DarknetResponseCode.AuthFailure,
		message: `Not sure how to hack ${serverDetails.modelId} servers`,
	};
}

export async function execute(ns: NS) {
	if (ns.dnet.isDarknetServer()) {
		// const myServer = ns.getServer();
		// const freeRam = myServer.maxRam - myServer.ramUsed;
		// if (freeRam > 0) ns.ramOverride(ns.getRunningScript()!.ramUsage + freeRam);

		if (ns.dnet.getBlockedRam() > 0) await ns.dnet.memoryReallocation();
	}

	const player = ns.getPlayer();
	const connectedServers = ns.dnet.probe();

	for (const hostname of connectedServers) {
		if (pwnedServers.has(hostname)) continue;
		const serverDetails = ns.dnet.getServerDetails(hostname);
		if (!serverDetails.isOnline || serverDetails.requiredCharismaSkill > player.skills.charisma) continue;

		if (ns.getRunningScript(ns.getScriptName(), hostname)) continue;

		const result = await getSession(ns, hostname, serverDetails);
		if (!result.success) continue;

		ns.print(`${hostname} data: ${JSON.stringify(result.data, null, 2)}`);

		ns.killall(hostname);
		ns.scp(ns.getScriptName(), hostname, ns.getHostname());
		ns.exec(ns.getScriptName(), hostname);
		pwnedServers.add(hostname);
	}
}

export async function main(ns: NS) {
	ns.disableLog('ALL');
	ns.clearLog();
	// ns.ui.openTail();

	pwnedServers.clear();

	while (true) {
		await execute(ns);
		await ns.dnet.nextMutation();
	}
}
