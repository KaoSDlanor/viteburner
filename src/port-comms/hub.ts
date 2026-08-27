import type { NS } from '@ns';

export const TO_HUB_PORT = 1;
export const FROM_HUB_PORT = 2;
export const EMPTY_PORT_RETURN = 'NULL PORT DATA';

export function onPortData(ns: NS, data: any) {
	ns.writePort()
}

export async function main(ns: NS) {
	while (true) {
		const portData = ns.readPort(TO_HUB_PORT);
		if (portData !== EMPTY_PORT_RETURN) onPortData(ns, portData);

		await ns.nextPortWrite(TO_HUB_PORT);
	}
}
