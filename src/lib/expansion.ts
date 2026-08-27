import type { NS } from '@ns';
import { FunctionType, log } from './logs';
import { config } from './config';
import { BACKDOOR_SERVERS, HOME_SERVER } from './constants';

export const hackableServers = new Set<string>();
export const hacknetServers = new Set<string>();
export const knownServers = new Set<string>();
export const controlledServers = new Set<string>();
export const insufficientSkillServers = new Set<string>();
export const serverPaths = new Map<string, string[]>();
export const serversToBackdoor = new Set<string>();

function crawl(ns: NS, serverName: string, path: string[]) {
	for (const connectedServer of ns.scan(serverName)) {
		if (knownServers.has(connectedServer)) continue;
		knownServers.add(connectedServer);
		if (!serverPaths.has(connectedServer)) serverPaths.set(connectedServer, [...path, connectedServer]);
		crawl(ns, connectedServer, [...path, connectedServer]);
	}
}

function identifyHackable(ns: NS) {
	for (const serverName of insufficientSkillServers) {
		if (ns.getServerRequiredHackingLevel(serverName) >= ns.getPlayer().skills.hacking) continue;
		hackableServers.add(serverName);
		insufficientSkillServers.delete(serverName);
		log(`${serverName} promoted to hackable`, [serverName], [FunctionType.Expansion]);
		ns.toast(`${serverName} promoted to hackable`);
	}
}

async function pwn(ns: NS) {
	for (const serverName of knownServers) {
		if (controlledServers.has(serverName)) continue;
		const server = ns.getServer(serverName);
		if (server.purchasedByPlayer && serverName.startsWith('hacknet-server-')) {
			hacknetServers.add(serverName);
			continue;
		}

		if (!ns.hasRootAccess(serverName)) {
			ns.brutessh(serverName);
			ns.ftpcrack(serverName);
			ns.relaysmtp(serverName);
			ns.httpworm(serverName);
			ns.sqlinject(serverName);
			if (!ns.nuke(serverName)) continue;
		}

		controlledServers.add(serverName);
		if (!server.purchasedByPlayer) {
			if ((server.requiredHackingSkill ?? 0) >= ns.getPlayer().skills.hacking) {
				insufficientSkillServers.add(serverName);
			} else {
				hackableServers.add(serverName);
			}
		}

		log(`pwned ${serverName}`, [serverName], [FunctionType.Expansion]);
	}
}

function provisionServer(ns: NS) {
	if (!config.value.serverProvisioning.enabled) return;
	const cloudServers = ns.cloud.getServerNames();
	const availableMoney = ns.getPlayer().money;
	let ramAmount = config.value.serverProvisioning.minimumRam;
	if (availableMoney < ns.cloud.getServerCost(ramAmount)) return;
	while (true) {
		const upgradedRam = ramAmount * 2;
		if (upgradedRam > Math.min(config.value.serverProvisioning.maximumRam, ns.cloud.getRamLimit())) break;
		const upgradeCost = ns.cloud.getServerCost(upgradedRam);
		if (availableMoney >= upgradeCost) {
			ramAmount = upgradedRam;
		} else {
			break;
		}
	}

	if (cloudServers.length < ns.cloud.getServerLimit()) {
		const serverName = ns.cloud.purchaseServer(
			`cloud-server-${String(cloudServers.length).padStart(2, '0')}`,
			ramAmount,
		);
		if (serverName) {
			log(
				`Provisioned server ${serverName} with ${ramAmount}GB RAM for $${ns.format.number(
					ns.cloud.getServerCost(ramAmount),
				)}`,
				[serverName],
				[FunctionType.Expansion],
			);
		}
	} else {
		for (const cloudServerName of cloudServers) {
			if (ns.getServerMaxRam(cloudServerName) >= ramAmount) continue;
			ns.cloud.upgradeServer(cloudServerName, ramAmount);
			ns.killall(cloudServerName);
			controlledServers.delete(cloudServerName);
			log(`Upgraded ${cloudServerName} to ${ramAmount}GB RAM`, [cloudServerName], [FunctionType.Expansion]);
			return;
		}
	}
}

function unlockPrograms(ns: NS) {
	if (!ns.singularity.purchaseTor()) return false;

	const programs = ns.singularity.getDarkwebPrograms();
	for (const programName of programs) {
		if (!ns.singularity.purchaseProgram(programName)) return false;
	}

	return true;
}

async function faction(ns: NS) {
	const player = ns.getPlayer();
	for (const factionName of Object.values(ns.enums.FactionName)) {
		if (player.factions.includes(factionName)) continue;
		const requirements = ns.singularity.getFactionInviteRequirements(factionName);
		for (const requirement of requirements) {
			if (requirement.type === 'backdoorInstalled') {
				const server = ns.getServer(requirement.server);
				if (server.backdoorInstalled) continue;
				if (!ns.hasRootAccess(requirement.server) || (server.requiredHackingSkill ?? 0) > ns.getPlayer().skills.hacking)
					continue;
				const serverPath = serverPaths.get(requirement.server);
				if (serverPath == null) continue;
				for (const pathServerName of serverPath) {
					ns.singularity.connect(pathServerName);
				}
				await ns.singularity.installBackdoor();
				ns.singularity.connect('home');
			}
		}
	}

	for (const factionName of ns.singularity.checkFactionInvitations()) {
		if ((await ns.singularity.getFactionEnemies(factionName).length) > 0) continue;
		ns.singularity.joinFaction(factionName);
	}
}

export function reset() {
	controlledServers.clear();
	knownServers.clear();
	knownServers.add(HOME_SERVER);
	insufficientSkillServers.clear();
	hackableServers.clear();
	hackableServers.add('n00dles');
	hacknetServers.clear();
	serverPaths.clear();
	serversToBackdoor.clear();
	BACKDOOR_SERVERS.forEach((serverName) => serversToBackdoor.add(serverName));
}

export async function execute(ns: NS) {
	crawl(ns, HOME_SERVER, [HOME_SERVER]);
	identifyHackable(ns);
	await pwn(ns);
	unlockPrograms(ns);
	provisionServer(ns);
	await faction(ns);
}
