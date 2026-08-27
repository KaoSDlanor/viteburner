import type { NS } from '@ns';
import { BaseBoardNode, BoardPiece, getBaseNeighbours, getBaseNode } from './helpers';

export type Chain = {
	id: number;
	type: BoardPiece;
	nodes: Set<string>;
	emptyNeighbours: Set<string>;
	friendlyNeighbours: Set<string>;
	enemyNeighbours: Set<string>;
};
export type Node = BaseBoardNode & {
	chainId: number;
	emptyNeighbours: Set<string>;
	friendlyNeighbours: Set<string>;
	enemyNeighbours: Set<string>;
};
export type Board = {
	size: number;
	nodesByPosition: Node[][];
	nodesById: Map<string, Node>;
	chainsById: Map<number, Chain>;
};

export type MoveScores = number[][];

export function assessBoard(baseBoard: string[]) {
	const board: Board = {
		size: baseBoard[0].length,
		nodesByPosition: [],
		nodesById: new Map(),
		chainsById: new Map(),
	};

	let nextChainId = 0;

	function assessNode(baseNode: BaseBoardNode, currentChain?: Chain) {
		if (board.nodesById.has(baseNode.id)) return;
		if (currentChain == null || currentChain.type !== baseNode.type) {
			currentChain = {
				type: baseNode.type,
				id: nextChainId++,
				nodes: new Set(),
				emptyNeighbours: new Set(),
				friendlyNeighbours: new Set(),
				enemyNeighbours: new Set(),
			};
			board.chainsById.set(currentChain.id, currentChain);
		}
		currentChain.nodes.add(baseNode.id);

		const node: Node = {
			...baseNode,
			chainId: currentChain.id,
			emptyNeighbours: new Set(),
			friendlyNeighbours: new Set(),
			enemyNeighbours: new Set(),
		};
		board.nodesById.set(node.id, node);
		if (board.nodesByPosition[node.x] == null) board.nodesByPosition[node.x] = [];
		board.nodesByPosition[node.x][node.y] = node;

		for (const neighbour of getBaseNeighbours(baseBoard, baseNode)) {
			if (neighbour.type === BoardPiece.Empty) node.emptyNeighbours.add(neighbour.id);
			if (neighbour.type === BoardPiece.Friendly) node.friendlyNeighbours.add(neighbour.id);
			if (neighbour.type === BoardPiece.Enemy) node.enemyNeighbours.add(neighbour.id);
			if (neighbour.type === baseNode.type && neighbour.type !== BoardPiece.Wall) assessNode(neighbour, currentChain);
		}

		if (currentChain.type !== BoardPiece.Empty)
			currentChain.emptyNeighbours = currentChain.emptyNeighbours.union(node.emptyNeighbours);
		if (currentChain.type !== BoardPiece.Friendly)
			currentChain.friendlyNeighbours = currentChain.friendlyNeighbours.union(node.friendlyNeighbours);
		if (currentChain.type !== BoardPiece.Enemy)
			currentChain.enemyNeighbours = currentChain.enemyNeighbours.union(node.enemyNeighbours);
	}

	const size = baseBoard[0].length;
	for (let x = 0; x < size; x++) {
		for (let y = 0; y < size; y++) {
			assessNode(getBaseNode(baseBoard, x, y));
		}
	}

	return board;
}

export function scoreChainCapture(chain: Chain) {
	return 1 / (chain.emptyNeighbours.size * chain.emptyNeighbours.size);
}

export function predictNodeSecurity(board: Board, node: Node) {
	if (node.type !== BoardPiece.Empty) return 0;

	let connectedEmptyNodes = new Set<string>(node.emptyNeighbours);
	for (const neighbourId of node.friendlyNeighbours) {
		const neighbour = board.nodesById.get(neighbourId);
		if (neighbour == null) continue;
		const chain = board.chainsById.get(neighbour.chainId);
		if (chain == null) continue;
		connectedEmptyNodes = connectedEmptyNodes.union(chain.emptyNeighbours);
	}
	connectedEmptyNodes.delete(node.id);

	return connectedEmptyNodes.size;
}

export function addScore(existingScores: MoveScores, x: number, y: number, score: number) {
	if (score === 0) return;
	if (existingScores[x] == null) existingScores[x] = [];
	if (existingScores[x][y] == null) existingScores[x][y] = 0;
	existingScores[x][y] += score;
}

export function mergeScores(board: Board, mergeList: { scores: MoveScores; weight: number }[]): MoveScores {
	const moveScores: MoveScores = [];

	for (let x = 0; x < board.size; x++) {
		for (let y = 0; y < board.size; y++) {
			const score = mergeList.reduce((score, mergeItem) => score + (mergeItem.scores[x]?.[y] ?? 0), 0);
			if (score === 0) continue;
			addScore(moveScores, x, y, score);
		}
	}

	return normalizeScores(moveScores);
}

export function scoreAttack(board: Board, validMoves: boolean[][]): MoveScores {
	const moveScores: MoveScores = [];
	for (const chain of board.chainsById.values()) {
		if (chain.type !== BoardPiece.Enemy) continue;
		const chainScore = scoreChainCapture(chain);
		for (const nodeId of chain.emptyNeighbours) {
			const node = board.nodesById.get(nodeId);
			if (node == null) continue;
			if (validMoves[node.x]?.[node.y] !== true) continue;
			const isTakeScore = chain.emptyNeighbours.size === 1 ? 10 : 1;
			const score = chainScore * isTakeScore * predictNodeSecurity(board, node);
			if (score <= 0) continue;

			addScore(moveScores, node.x, node.y, score);
		}
	}

	return normalizeScores(moveScores);
}

export function scoreDefense(board: Board, validMoves: boolean[][]): MoveScores {
	const moveScores: MoveScores = [];
	for (const chain of board.chainsById.values()) {
		if (chain.type !== BoardPiece.Friendly) continue;
		if (chain.emptyNeighbours.size > 1) continue;
		const chainScore = scoreChainCapture(chain);
		for (const nodeId of chain.emptyNeighbours) {
			const node = board.nodesById.get(nodeId);
			if (node == null) continue;
			if (validMoves[node.x]?.[node.y] !== true) continue;
			const nodeScore = predictNodeSecurity(board, node);
			if (nodeScore <= chain.emptyNeighbours.size) continue;

			addScore(moveScores, node.x, node.y, chainScore * nodeScore);
		}
	}

	return normalizeScores(moveScores);
}

export function scoreExpansion(board: Board, validMoves: boolean[][]): MoveScores {
	const moveScores: MoveScores = [];
	for (const node of board.nodesById.values()) {
		if (validMoves[node.x]?.[node.y] !== true) continue;
		const freedomScore = node.emptyNeighbours.size;
		let controlScore = 0;
		for (const neighbourId of node.emptyNeighbours) {
			const neighbour = board.nodesById.get(neighbourId);
			if (neighbour == null) continue;
			controlScore += neighbour.friendlyNeighbours.size + 4 - neighbour.emptyNeighbours.size;
		}
		addScore(moveScores, node.x, node.y, freedomScore + controlScore);
	}

	return normalizeScores(moveScores);
}

export function normalizeScores(existingScores: MoveScores) {
	const allScores = existingScores.flat();
	const maxScore = Math.max(0, ...allScores);
	const minScore = Math.min(0, ...allScores);

	return existingScores.map((row) => row.map((score) => (score - minScore) / (maxScore - minScore)));
}

export async function main(ns: NS) {
	ns.disableLog('ALL');
	ns.clearLog();
	ns.ui.openTail();

	while (true) {
		const board = assessBoard(ns.go.getBoardState());
		ns.clearLog();
		ns.print(ns.go.getBoardState());
		ns.print(
			JSON.stringify(
				Array.from(board.chainsById.values()),
				(key, value) => (value instanceof Set ? [...value].sort() : value),
				2,
			),
		);
		await ns.sleep(1000);
	}
}
