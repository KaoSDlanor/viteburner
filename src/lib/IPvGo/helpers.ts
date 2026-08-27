export enum BoardPiece {
	Friendly = 'X',
	Enemy = 'O',
	Empty = '.',
	Wall = '#',
}

export type BaseBoardNode = {
	id: string;
	x: number;
	y: number;
	type: BoardPiece;
};

export function getBaseNode(baseBoard: string[], x: number, y: number): BaseBoardNode {
	const type = (baseBoard[x]?.[y] ?? BoardPiece.Wall) as BoardPiece;
	return {
		id: `${String.fromCodePoint(64 + x + 1)}.${y + 1}`,
		x,
		y,
		type,
	};
}

export function getBaseNeighbours(baseBoard: string[], baseNode: BaseBoardNode) {
	return [
		[-1, 0],
		[1, 0],
		[0, -1],
		[0, 1],
	].map(([dx, dy]) => getBaseNode(baseBoard, baseNode.x + dx, baseNode.y + dy));
}
