import type { NS } from '@ns';
// import { reset as resetCodingContracts, execute as executeCodingContracts } from './lib/coding-contracts';
import { reset as resetExpansion, execute as executeExpansion } from './lib/expansion';
import { execute as executeHacking } from './lib/hacking';
import { execute as executeHacknet } from './lib/hnet';
import { FunctionType, log, addListener as onLogged } from './lib/logs';

type Task<R = unknown> = (ns: NS) => Promise<R>;
export const queuedTasks = [] as Task[];

export async function queueTask<R>(task: Task<R>) {
	return await new Promise<R>((resolve, reject) => {
		queuedTasks.push(async (ns) => {
			try {
				resolve(await task(ns));
			} catch (e) {
				reject(e);
			}
		});
	});
}

export async function main(ns: NS) {
	ns.disableLog('ALL');
	ns.clearLog();
	ns.ui.openTail();
	// resetCodingContracts();
	resetExpansion();

	onLogged((message) => ns.print(message), ['*'], ['*']);

	while (true) {
		while (true) {
			const task = queuedTasks.shift();
			if (task == null) break;
			try {
				await task(ns);
			} catch (e) {
				log(String(e), [ns.getHostname()], [FunctionType.QueuedTask]);
			}
		}

		await executeExpansion(ns);
		// executeCodingContracts(ns);
		executeHacknet(ns);
		executeHacking(ns);
		ns.ui.renderTail();
		await ns.sleep(200);
	}
}
