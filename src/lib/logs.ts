const MAX_LOGS_PER_RECORD = 50;

export enum FunctionType {
	CodingContract = 'CodingContract',
	Expansion = 'Expansion',
	Factions = 'Factions',
	Income = 'Income',
	QueuedTask = 'QueuedTask',
}

export const logs = {
	byServer: {} as Record<string, string[]>,
	byFunction: {} as Partial<Record<FunctionType, string[]>>,
};

export function recordLog(message: string, list: string[], maxHistory = MAX_LOGS_PER_RECORD) {
	list.push(message);
	while (list.length > maxHistory) {
		list.shift();
	}
}

export type LogEventListener = (
	message: string,
	relevantServers: string[],
	relevantFunctions: FunctionType[],
) => unknown;
const eventListeners = {
	byServer: {} as Record<string, LogEventListener[]>,
	byFunction: {} as Partial<Record<FunctionType | '*', LogEventListener[]>>,
};
export function addListener(
	callback: LogEventListener,
	relevantServers: string[],
	relevantFunctions: (FunctionType | '*')[],
) {
	for (const serverName of relevantServers) {
		if (eventListeners.byServer[serverName] == null) eventListeners.byServer[serverName] = [];
		eventListeners.byServer[serverName].push(callback);
	}
	for (const functionName of relevantFunctions) {
		if (eventListeners.byFunction[functionName] == null) eventListeners.byFunction[functionName] = [];
		eventListeners.byFunction[functionName]!.push(callback);
	}

	let cleanedUp = false;
	return function removeListener() {
		if (cleanedUp) return;
		cleanedUp = true;

		for (const serverName of relevantServers) {
			if (eventListeners.byServer[serverName] == null) continue;
			const index = eventListeners.byServer[serverName].indexOf(callback);
			if (index > -1) eventListeners.byServer[serverName].splice(index, 1);
		}
		for (const functionName of relevantFunctions) {
			if (eventListeners.byFunction[functionName] == null) continue;
			const index = eventListeners.byFunction[functionName]!.indexOf(callback);
			if (index > -1) eventListeners.byFunction[functionName]!.splice(index, 1);
		}
	};
}

export function log(message: string, relevantServers: string[], relevantFunctions: FunctionType[]) {
	for (const serverName of relevantServers) {
		if (logs.byServer[serverName] == null) logs.byServer[serverName] = [];
		recordLog(message, logs.byServer[serverName]);
	}
	for (const functionName of relevantFunctions) {
		if (logs.byFunction[functionName] == null) logs.byFunction[functionName] = [];
		recordLog(message, logs.byFunction[functionName]!);
	}

	const serverBasedCallbacks = new Set<LogEventListener>();
	for (const serverName of relevantServers) {
		for (const eventListener of eventListeners.byServer[serverName] ?? []) {
			serverBasedCallbacks.add(eventListener);
		}
		for (const eventListener of eventListeners.byServer['*'] ?? []) {
			serverBasedCallbacks.add(eventListener);
		}
	}
	const functionBasedCallbacks = new Set<LogEventListener>();
	for (const functionName of relevantFunctions) {
		for (const eventListener of eventListeners.byFunction[functionName] ?? []) {
			functionBasedCallbacks.add(eventListener);
		}
		for (const eventListener of eventListeners.byFunction['*'] ?? []) {
			functionBasedCallbacks.add(eventListener);
		}
	}

	for (const eventHandler of [...serverBasedCallbacks].filter((eventHandler) =>
		functionBasedCallbacks.has(eventHandler),
	)) {
		try {
			eventHandler(message, relevantFunctions, relevantFunctions);
		} catch (e) {
			/* do nothing */
		}
	}
}

export function reset() {
	logs.byServer = {};
	logs.byFunction = {};
	eventListeners.byServer = {};
	eventListeners.byFunction = {};
}
