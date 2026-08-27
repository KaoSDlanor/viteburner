import { FunctionType, log } from '@/lib/logs';
import type { NS, Server } from '@ns';

export enum Operation {
	Grow = 'grow',
	Hack = 'hack',
	Weaken = 'weaken',
}
export const OPERATION_COMPLETE_ORDER = [Operation.Hack, Operation.Grow, Operation.Weaken] as const;
export const OPERATION_FILES: Record<Operation, string> = {
	[Operation.Grow]: '/lib/batch/grow.js',
	[Operation.Hack]: '/lib/batch/hack.js',
	[Operation.Weaken]: '/lib/batch/weaken.js',
};

export const DELAY_BETWEEN_OPERATIONS = 200;
export const DELAY_BETWEEN_BATCHES = 200;
export const BATCH_PERCENT_MONEY_TO_STEAL = 0.25;

export function getOperationRamCost(ns: NS, operation: Operation) {
	const ramCost = ns.getScriptRam(OPERATION_FILES[operation], ns.getHostname());
	if (!ramCost) {
		throw new Error(`Failed to calculate RAM cost for operation ${operation} via script ${OPERATION_FILES[operation]}`);
	}
	return ramCost;
}

export function getOperationDuration(ns: NS, targetServer: Server, operation: Operation) {
	switch (operation) {
		case Operation.Grow:
			return ns.getGrowTime(targetServer.hostname);
		case Operation.Hack:
			return ns.getHackTime(targetServer.hostname);
		case Operation.Weaken:
			return ns.getWeakenTime(targetServer.hostname);
		default:
			throw new Error(`GetOperationDuration: Unknown operation ${operation satisfies never}`);
	}
}

export type ExecuteOperationtOptions = {
	executingServer: Server;
	targetServer: Server;
	operation: Operation;
	threadCount: number;
	startTime: number;
};
function executeOperation(ns: NS, options: ExecuteOperationtOptions) {
	const scriptName = OPERATION_FILES[options.operation];
	if (!ns.scp(scriptName, options.executingServer.hostname, ns.getHostname())) {
		throw new Error('Failed to transfer operation file');
	}

	const pid = ns.exec(
		scriptName,
		options.executingServer.hostname,
		options.threadCount,
		options.targetServer.hostname,
		options.startTime,
	);
	if (!pid) {
		throw new Error(`Failed to exec "${scriptName}" on "${options.executingServer.hostname}"`);
	}
}

export type PlanOperationOptions = {
	executingServer: Server;
	targetServer: Server;
	operation: Operation;
	threadCount: number;
};
export function planOperation(ns: NS, options: PlanOperationOptions) {
	const duration = options.threadCount > 0 ? getOperationDuration(ns, options.targetServer, options.operation) : 0;
	let desiredEndTime = 0;

	function setEndTime(newEndTime: number) {
		const { baseEndTime } = predict();
		if (baseEndTime > newEndTime) {
			throw new Error(
				`Invalid end time for operation ${options.operation}. ${new Date(baseEndTime).toISOString()} < ${new Date(
					newEndTime,
				).toISOString()}`,
			);
		}

		desiredEndTime = newEndTime;
	}

	function predict() {
		const baseEndTime = Date.now() + duration + 100;
		const endTime = Math.max(baseEndTime, desiredEndTime);
		const startTime = endTime - duration;
		return {
			baseEndTime,
			endTime,
			startTime,
			duration,
		};
	}

	function execute() {
		if (options.threadCount <= 0) return;
		const { startTime } = predict();
		executeOperation(ns, {
			...options,
			startTime,
		});
	}

	return {
		duration,
		setEndTime,
		predict,
		execute,
	};
}

export const BATCH_END_TIMES: Record<string, number> = {};

function batchRunning(ns: NS, targetServer: Server) {
	return (BATCH_END_TIMES[targetServer.hostname] ?? 0) > Date.now() - DELAY_BETWEEN_BATCHES;
}

export enum BatchFailedReason {
	TargetServerInvalid = 'TargetServerInvalid',
	TargetServerBusy = 'TargetServerBusy',
	ExecutingServerInsufficientRam = 'ExecutingServerInsufficientRam',
}

export enum BatchFocus {
	Money = 'Money',
	Exp = 'Exp',
}

export type BatchOptions = {
	executingServer: Server;
	targetServer: Server;
	allowPartialBatch: boolean;
	focus: BatchFocus;
};

function calculateThreads(
	ns: NS,
	options: BatchOptions,
): [Record<Operation, number>, null] | [null, BatchFailedReason] {
	if (
		options.targetServer.hackDifficulty == null ||
		options.targetServer.minDifficulty == null ||
		options.targetServer.moneyAvailable == null ||
		options.targetServer.moneyMax == null
	)
		return [null, BatchFailedReason.TargetServerInvalid];

	const hackRamCost = getOperationRamCost(ns, Operation.Hack);
	const growRamCost = getOperationRamCost(ns, Operation.Grow);
	const weakenRamCost = getOperationRamCost(ns, Operation.Weaken);

	const isWeakened =
		options.targetServer.hackDifficulty <=
		options.targetServer.minDifficulty + ns.weakenAnalyze(1, options.executingServer.cpuCores);
	const availableRam = options.executingServer.maxRam - options.executingServer.ramUsed;

	if (!isWeakened) {
		if (batchRunning(ns, options.targetServer)) return [null, BatchFailedReason.TargetServerBusy];
		const maxThreads = Math.floor(availableRam / weakenRamCost);
		if (maxThreads <= 0) return [null, BatchFailedReason.ExecutingServerInsufficientRam];
		const threadsRequired = Math.ceil(
			(options.targetServer.hackDifficulty - options.targetServer.minDifficulty) /
				ns.weakenAnalyze(1, options.executingServer.cpuCores),
		);
		if (threadsRequired < maxThreads && !options.allowPartialBatch)
			return [null, BatchFailedReason.ExecutingServerInsufficientRam];

		return [
			{
				[Operation.Hack]: 0,
				[Operation.Grow]: 0,
				[Operation.Weaken]: Math.min(maxThreads, threadsRequired),
			},
			null,
		];
	}

	if (options.focus === BatchFocus.Exp) {
		const growThreads = Math.floor(availableRam / growRamCost);
		if (growThreads <= 0) return [null, BatchFailedReason.ExecutingServerInsufficientRam];
		return [{ [Operation.Hack]: 0, [Operation.Grow]: growThreads, [Operation.Weaken]: 0 }, null];
	}

	const moneyPctPerHack = ns.hackAnalyze(options.targetServer.hostname);
	let percentToSteal = BATCH_PERCENT_MONEY_TO_STEAL;
	while (true) {
		const hackThreads = Math.ceil(percentToSteal / moneyPctPerHack);
		const growThreads = Math.ceil(
			ns.growthAnalyze(
				options.targetServer.hostname,
				options.targetServer.moneyMax /
					(options.targetServer.moneyAvailable - options.targetServer.moneyAvailable * moneyPctPerHack * hackThreads),
				options.executingServer.cpuCores,
			),
		);

		const securityIncrease =
			ns.hackAnalyzeSecurity(hackThreads, options.targetServer.hostname) +
			ns.growthAnalyzeSecurity(growThreads, options.targetServer.hostname, options.executingServer.cpuCores);
		const weakenThreads = Math.ceil(
			(securityIncrease + options.targetServer.hackDifficulty - options.targetServer.minDifficulty) /
				ns.weakenAnalyze(1, options.executingServer.cpuCores),
		);

		const totalRamRequired = hackThreads * hackRamCost + growThreads * growRamCost + weakenThreads * weakenRamCost;
		if (totalRamRequired > availableRam) {
			if (hackThreads <= 1 || !options.allowPartialBatch) {
				break;
			}
			percentToSteal /= 2;
			continue;
		}

		return [{ [Operation.Hack]: hackThreads, [Operation.Grow]: growThreads, [Operation.Weaken]: weakenThreads }, null];
	}

	const baseRequiredGrowth = Math.ceil(
		ns.growthAnalyze(
			options.targetServer.hostname,
			Math.max(1, options.targetServer.moneyMax / options.targetServer.moneyAvailable),
			options.executingServer.cpuCores,
		),
	);
	if (baseRequiredGrowth > 0) {
		if (batchRunning(ns, options.targetServer)) return [null, BatchFailedReason.TargetServerBusy];
		const maxGrowThreads = Math.floor(availableRam / growRamCost);
		if (maxGrowThreads <= 0) return [null, BatchFailedReason.ExecutingServerInsufficientRam];
		if (baseRequiredGrowth < maxGrowThreads && !options.allowPartialBatch)
			return [null, BatchFailedReason.ExecutingServerInsufficientRam];
		const growThreads = Math.min(maxGrowThreads, baseRequiredGrowth);

		const remainingRam = availableRam - growThreads * growRamCost;

		const maxWeakenThreads = Math.floor(remainingRam / weakenRamCost);
		const securityIncrease = ns.growthAnalyzeSecurity(
			growThreads,
			options.targetServer.hostname,
			options.executingServer.cpuCores,
		);
		const weakenRequiredThreads = Math.ceil(
			(securityIncrease + options.targetServer.hackDifficulty - options.targetServer.minDifficulty) /
				ns.weakenAnalyze(1, options.executingServer.cpuCores),
		);
		const weakenThreads = Math.min(maxWeakenThreads, weakenRequiredThreads);

		return [
			{
				[Operation.Hack]: 0,
				[Operation.Grow]: growThreads,
				[Operation.Weaken]: weakenThreads,
			},
			null,
		];
	}

	return [null, BatchFailedReason.ExecutingServerInsufficientRam];
}

export function execBatch(ns: NS, options: BatchOptions): [true, null] | [false, BatchFailedReason] {
	if (options.targetServer.moneyAvailable == null) return [false, BatchFailedReason.TargetServerInvalid];

	const threadCalculateReturn = calculateThreads(ns, options);
	if (threadCalculateReturn[0] == null) return [false, threadCalculateReturn[1]];
	const threads = threadCalculateReturn[0];

	if (options.focus === BatchFocus.Exp) {
		if (threads[Operation.Weaken] > 0) {
			executeOperation(ns, {
				executingServer: options.executingServer,
				targetServer: options.targetServer,
				operation: Operation.Weaken,
				threadCount: threads[Operation.Weaken],
				startTime: 0,
			});
		}
		if (threads[Operation.Grow] > 0) {
			executeOperation(ns, {
				executingServer: options.executingServer,
				targetServer: options.targetServer,
				operation: Operation.Grow,
				threadCount: threads[Operation.Grow],
				startTime: 0,
			});
		}
		return [true, null];
	}

	const plannedOperations: Record<Operation, ReturnType<typeof planOperation>> = {
		[Operation.Hack]: planOperation(ns, {
			executingServer: options.executingServer,
			targetServer: options.targetServer,
			operation: Operation.Hack,
			threadCount: threads[Operation.Hack],
		}),
		[Operation.Grow]: planOperation(ns, {
			executingServer: options.executingServer,
			targetServer: options.targetServer,
			operation: Operation.Grow,
			threadCount: threads[Operation.Grow],
		}),
		[Operation.Weaken]: planOperation(ns, {
			executingServer: options.executingServer,
			targetServer: options.targetServer,
			operation: Operation.Weaken,
			threadCount: threads[Operation.Weaken],
		}),
	};

	const percentToSteal = ns.hackAnalyze(options.targetServer.hostname) * threads[Operation.Hack];

	const batchDuration =
		Math.max(...Object.values(plannedOperations).map((operation) => operation.predict().duration)) + 100;
	const endTime = Math.max(
		Date.now() + batchDuration,
		(BATCH_END_TIMES[options.targetServer.hostname] ?? 0) + DELAY_BETWEEN_BATCHES,
	);
	const wastedTime = Math.max(0, endTime - Date.now() - Math.max(5_000, batchDuration));
	const wastedPercent = wastedTime / batchDuration;
	if (threads[Operation.Hack] > 0 && wastedPercent > percentToSteal / BATCH_PERCENT_MONEY_TO_STEAL)
		return [false, BatchFailedReason.TargetServerBusy];

	for (const [index, operation] of OPERATION_COMPLETE_ORDER.entries()) {
		const plannedOperation = plannedOperations[operation];
		plannedOperation.setEndTime(endTime + (index + 1) * DELAY_BETWEEN_OPERATIONS);
		plannedOperation.execute();
	}
	BATCH_END_TIMES[options.targetServer.hostname] =
		endTime + (OPERATION_COMPLETE_ORDER.length - 1) * DELAY_BETWEEN_OPERATIONS;
	log(
		`${options.targetServer.hostname} ${(percentToSteal * 100).toFixed(0)}%=$${ns.format.number(
			options.targetServer.moneyAvailable * percentToSteal,
			0,
		)} (${threads[Operation.Hack]}/${threads[Operation.Grow]}/${threads[Operation.Weaken]}) ${ns.format.time(
			endTime - Date.now(),
		)} +${(wastedPercent * 100).toFixed(0)}% from ${options.executingServer.hostname}`,
		[options.executingServer.hostname, options.targetServer.hostname],
		[FunctionType.Income],
	);
	return [true, null];
}
