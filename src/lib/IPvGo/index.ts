import type { GoOpponent, NS } from '@ns';
import { assessBoard, Board, scoreAttack, scoreDefense, scoreExpansion, mergeScores } from './analytics';

function getMoves(board: Board, validMoves: boolean[][]): { x: number; y: number; score: number }[] {
	const moveScores = mergeScores(board, [
		{ scores: scoreAttack(board, validMoves), weight: 1 },
		{ scores: scoreDefense(board, validMoves), weight: 1.1 },
		{ scores: scoreExpansion(board, validMoves), weight: 0.5 },
	]);

	const moves = moveScores
		.map((row, x) =>
			row.map((score, y) => ({
				x,
				y,
				score,
			})),
		)
		.flat(1)
		.sort((moveA, moveB) => moveB.score - moveA.score);

	return moves;
}

async function runGame(ns: NS) {
	while (true) {
		const opponentTurn = await ns.go.opponentNextTurn();
		if (opponentTurn.type === 'gameOver') break;
		// if (opponentTurn.type === 'pass') {
		// 	const gameState = ns.go.getGameState();
		// 	if (gameState.blackScore > gameState.whiteScore + gameState.komi) {
		// 		const result = await ns.go.passTurn();
		// 		if (result.type === 'gameOver') break;
		// 		continue;
		// 	}
		// }

		const baseBoard = ns.go.getBoardState();
		const board = assessBoard(baseBoard);
		const validMoves = ns.go.analysis.getValidMoves();

		const moves = getMoves(board, validMoves);
		for (const move of moves) {
			ns.go.analysis.highlightPoint(
				move.x,
				move.y,
				`rgb(${255 * (1 - move.score)}, ${255 * move.score}, 0)`,
				move.score.toFixed(2),
			);
		}
		// await ns.sleep(10_000);

		const result = moves.length === 0 ? await ns.go.passTurn() : await ns.go.makeMove(moves[0].x, moves[0].y);
		if (result.type === 'gameOver') break;
	}
}

const GO_OPPONENTS: GoOpponent[] = ['Netburners', 'Daedalus' /* 'Slum Snakes', 'The Black Hand', 'Tetrads' */];

export async function main(ns: NS) {
	let opponentIndex = 0;
	while (true) {
		ns.go.resetBoardState(GO_OPPONENTS[opponentIndex], 5);
		opponentIndex = (opponentIndex + 1) % GO_OPPONENTS.length;
		await runGame(ns);
	}
}
