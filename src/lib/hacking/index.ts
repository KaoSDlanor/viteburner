import type { NS } from '@ns';
import { BatchFailedReason, execBatch, getOperationRamCost, OPERATION_COMPLETE_ORDER, BatchFocus } from './batch';
import { config } from '../config';
import { controlledServers, hackableServers, hacknetServers, knownServers } from '../expansion';

export function evaluateServers(ns: NS) {
	const player = ns.getPlayer();

	return Array.from(knownServers)
		.map((serverName) => ns.getServer(serverName))
		.filter(
			(
				server,
			): server is typeof server & {
				minDifficulty: number;
				moneyAvailable: number;
				moneyMax: number;
				hackDifficulty: number;
			} =>
				server.minDifficulty != null &&
				server.moneyAvailable != null &&
				server.moneyMax != null &&
				server.hackDifficulty != null &&
				server.moneyMax != null &&
				server.moneyMax > 1000,
		)
		.sort((serverA, serverB) => {
			// const serverAWeakened = serverA.minDifficulty >= serverA.hackDifficulty - ns.weakenAnalyze(1);
			// const serverBWeakened = serverB.minDifficulty >= serverB.hackDifficulty - ns.weakenAnalyze(1);
			// const serverWeakenedSort = (serverBWeakened ? 1 : 0) - (serverAWeakened ? 1 : 0);
			// if (serverWeakenedSort) return serverWeakenedSort;

			// const serverAGrown = serverA.moneyAvailable >= serverA.moneyMax;
			// const serverBGrown = serverA.moneyAvailable >= serverA.moneyMax;
			// const serverGrownSort = (serverBGrown ? 1 : 0) - (serverAGrown ? 1 : 0);
			// if (serverGrownSort) return serverGrownSort;

			// const now = Date.now();
			// const serverAEndTime = Math.max(now, BATCH_END_TIMES[serverA.hostname] ?? 0);
			// const serverBEndTime = Math.max(now, BATCH_END_TIMES[serverB.hostname] ?? 0);
			// const serverEndTimeSort = serverAEndTime - serverBEndTime;
			// if (serverEndTimeSort) return serverEndTimeSort;
			const fakeServerA: typeof serverA = { ...serverA, hackDifficulty: serverA.minDifficulty };
			const fakeServerB: typeof serverB = { ...serverB, hackDifficulty: serverB.minDifficulty };

			const batchTimeA = Math.max(
				ns.formulas.hacking.growTime(fakeServerA, player),
				ns.formulas.hacking.hackTime(fakeServerA, player),
				ns.formulas.hacking.weakenTime(fakeServerA, player),
			);
			const batchTimeB = Math.max(
				ns.formulas.hacking.growTime(fakeServerB, player),
				ns.formulas.hacking.hackTime(fakeServerB, player),
				ns.formulas.hacking.weakenTime(fakeServerB, player),
			);
			return fakeServerB.moneyMax / batchTimeB - fakeServerA.moneyMax / batchTimeA;
		});
}

export function execute(ns: NS) {
	const minRamForBatch = OPERATION_COMPLETE_ORDER.map((operaton) => getOperationRamCost(ns, operaton)).reduce(
		(a, b) => a + b,
	);

	const executingServers = [
		...Array.from(controlledServers),
		...(config.value.hacknet.runScripts ? Array.from(hacknetServers) : []),
	]
		.map((serverName) => ns.getServer(serverName))
		.sort((serverA, serverB) => serverB.maxRam - serverB.ramUsed - (serverA.maxRam - serverB.ramUsed));

	const targetServers =
		config.value.hacking.focus === BatchFocus.Exp
			? [ns.getServer('joesguns')]
			: evaluateServers(ns)
					.filter((server) => hackableServers.has(server.hostname))
					.slice(0, 10);

	for (const { hostname: executingServerName } of executingServers) {
		while (true) {
			if (!targetServers.length) break;
			const executingServer = ns.getServer(executingServerName);
			if (executingServer.maxRam - executingServer.ramUsed < minRamForBatch) break;

			const allowPartialBatch =
				ns.ps(executingServerName).length === (executingServerName === ns.getHostname() ? 1 : 0);
			const batchReturn = execBatch(ns, {
				executingServer,
				targetServer: ns.getServer(targetServers[0].hostname),
				allowPartialBatch,
				focus: config.value.hacking.focus,
			});
			if (!batchReturn[0]) {
				if (batchReturn[1] === BatchFailedReason.ExecutingServerInsufficientRam) {
					break;
				}
				targetServers.shift();
			}
		}
	}
}
