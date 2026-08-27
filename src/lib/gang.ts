import { GangMemberInfo, NS } from '@ns';
import { config } from './config';

enum GangTask {
	Unassigned = 'Unassigned',

	MugPeople = 'Mug People',
	DealDrugs = 'Deal Drugs',
	StrongarmCivilians = 'Strongarm Civilians',
	RunACon = 'Run a Con',
	ArmedRobbery = 'Armed Robbery',
	TraffickIllegalArms = 'Traffick Illegal Arms',
	HumanTrafficking = 'Human Trafficking',
	Terrorism = 'Terrorism',

	VigilanteJustice = 'Vigilante Justice',

	TrainCombat = 'Train Combat',
	TrainHacking = 'Train Hacking',
	TrainCharisma = 'Train Charisma',

	TerritoryWarfare = 'Territory Warfare',
}

const CRIME_TASKS: GangTask[] = [
	GangTask.MugPeople,
	GangTask.DealDrugs,
	GangTask.StrongarmCivilians,
	GangTask.RunACon,
	GangTask.ArmedRobbery,
	GangTask.TraffickIllegalArms,
	GangTask.HumanTrafficking,
	GangTask.Terrorism,
];

function pickJob(ns: NS, member: GangMemberInfo, optimizeFor: 'money' | 'respect') {
	return CRIME_TASKS.map(
		(task) =>
			({
				task,
				income:
					optimizeFor === 'money'
						? ns.formulas.gang.moneyGain(ns.gang.getGangInformation(), member, ns.gang.getTaskStats(task))
						: ns.formulas.gang.respectGain(ns.gang.getGangInformation(), member, ns.gang.getTaskStats(task)),
			} as const),
	).sort((a, b) => b.income - a.income)[0].task;
}

function expand(ns: NS, members: GangMemberInfo[]) {
	if (!config.value.gang.spendMoney) return;

	const sortedEquipment = ns.gang
		.getEquipmentNames()
		.map((name) => ({ name, cost: ns.gang.getEquipmentCost(name) }))
		.sort((a, b) => a.cost - b.cost);
	for (const { name: equipmentName } of sortedEquipment) {
		for (const member of members) {
			ns.gang.purchaseEquipment(member.name, equipmentName);
		}
	}
}

export function execute(ns: NS) {
	if (!ns.gang.inGang()) return;

	const gangMemberNames = ns.gang.getMemberNames();
	while (ns.gang.canRecruitMember()) {
		const name = `GANG_MEMBER_${String(gangMemberNames.length + 1).padStart(3, '0')}`;
		if (!ns.gang.recruitMember(name)) break;
		gangMemberNames.push(name);
		ns.gang.setMemberTask(name, GangTask.TrainCombat);
	}

	const gangInfo = ns.gang.getGangInformation();

	const members = gangMemberNames.map((gangMemberName) => ns.gang.getMemberInformation(gangMemberName));

	const membersByAscensionMultiplier = members.toSorted((a, b) => a.str_asc_mult - b.str_asc_mult);
	const membersByStat = members.toSorted((a, b) => a.str - b.str);

	const desiredVigilanteCount = Math.floor(
		Math.max((gangInfo.wantedLevel * members.length) / 1000, (1 - gangInfo.wantedPenalty) * members.length),
	);
	let vigilanteCount = 0;
	let workerCount = 0;
	for (const member of members) {
		const ascensionMultiplierIndex = membersByAscensionMultiplier.indexOf(member);
		const statIndex = membersByStat.indexOf(member);

		if (config.value.gang.expandTerritory && gangInfo.territoryClashChance === 0) {
			ns.gang.setMemberTask(member.name, GangTask.TerritoryWarfare);
		} else if (ascensionMultiplierIndex + 1 < members.length / 2 || statIndex + 1 < members.length / 4) {
			ns.gang.setMemberTask(member.name, GangTask.TrainCombat);
		} else if (vigilanteCount < desiredVigilanteCount) {
			ns.gang.setMemberTask(member.name, GangTask.VigilanteJustice);
			vigilanteCount++;
		} else {
			ns.gang.setMemberTask(member.name, pickJob(ns, member, workerCount++ % 2 === 0 ? 'money' : 'respect'));
		}

		const ascensionMultiplier = ns.gang.getAscensionResult(member.name);
		if ((ascensionMultiplier?.str ?? 0) >= 2) ns.gang.ascendMember(member.name);
	}

	expand(ns, members);
}

export async function main(ns: NS) {
	ns.disableLog('ALL');
	ns.clearLog();
	ns.ui.openTail();

	while (true) {
		execute(ns);
		await ns.gang.nextUpdate();
	}
}
