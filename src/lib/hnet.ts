import type { HacknetServerHashUpgrade, NodeStats, NS } from '@ns';
import { config } from './config';

// const MAX_PERCENT_HASH_STORAGE = 0.5;

function sellHashes(ns: NS) {
	if (!config.value.hacknet.sellHashes) return;
	// const hashCapacity = ns.hacknet.hashCapacity();
	const hashAmount = ns.hacknet.numHashes();
	const excessHashes = Math.max(0, hashAmount);

	const upgradeName: HacknetServerHashUpgrade = 'Sell for Money';
	const upgradeCost = ns.hacknet.hashCost(upgradeName);
	if (excessHashes >= upgradeCost) {
		ns.hacknet.spendHashes(upgradeName, '', Math.floor(excessHashes / upgradeCost));
	}
}

enum NodeStat {
	level = 'level',
	ram = 'ram',
	cores = 'cores',
}

function getUpgradeBenefit(ns: NS, nodeStats: NodeStats, stat: NodeStat) {
	const baseGainRate = ns.formulas.hacknetServers.hashGainRate(nodeStats.level, 0, nodeStats.ram, nodeStats.cores);
	const upgradedGainRate = ns.formulas.hacknetServers.hashGainRate(
		nodeStats.level + (stat === NodeStat.level ? 1 : 0),
		0,
		nodeStats.ram * (stat === NodeStat.ram ? 2 : 1),
		nodeStats.cores + (stat === NodeStat.cores ? 1 : 0),
	);

	return upgradedGainRate - baseGainRate;
}

function getUpgradeCost(ns: NS, nodeStats: NodeStats, stat: NodeStat) {
	switch (stat) {
		case NodeStat.level: {
			return ns.formulas.hacknetServers.levelUpgradeCost(nodeStats.level);
		}
		case NodeStat.ram: {
			return ns.formulas.hacknetServers.ramUpgradeCost(nodeStats.ram);
		}
		case NodeStat.cores: {
			return ns.formulas.hacknetServers.coreUpgradeCost(nodeStats.cores);
		}
		default: {
			throw new Error(`Invalid node stat: ${stat satisfies never}`);
		}
	}
}

function upgradeStat(ns: NS, index: number, stat: NodeStat) {
	switch (stat) {
		case NodeStat.level: {
			return ns.hacknet.upgradeLevel(index);
		}
		case NodeStat.ram: {
			return ns.hacknet.upgradeRam(index);
		}
		case NodeStat.cores: {
			return ns.hacknet.upgradeCore(index);
		}
		default: {
			throw new Error(`Invalid node stat: ${stat satisfies never}`);
		}
	}
}

function expand(ns: NS) {
	if (!config.value.hacknet.spendMoney) return;

	if (ns.hacknet.numNodes() < ns.hacknet.maxNumNodes()) {
		ns.hacknet.purchaseNode();
	}

	for (let index = 0; index < ns.hacknet.numNodes(); index++) {
		const nodeStats = ns.hacknet.getNodeStats(index);

		const possibleUpgrades = Object.values(NodeStat)
			.map((stat) => {
				return {
					stat,
					weightedBenefit: getUpgradeBenefit(ns, nodeStats, stat) / getUpgradeCost(ns, nodeStats, stat),
				};
			})
			.sort((a, b) => b.weightedBenefit - a.weightedBenefit);

		const stat = possibleUpgrades[0].stat;

		upgradeStat(ns, index, stat);
	}
}

export function execute(ns: NS) {
	sellHashes(ns);
	expand(ns);
}

export async function main(ns: NS) {
	while (true) {
		execute(ns);
		await ns.sleep(1_000);
	}
}
