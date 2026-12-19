export interface multiviewGrid {
	columns: number;
	rows: number;
	span: number;
}

export interface gridPlacement {
	column: string;
	row: string;
}

export const multiviewGridFor = (count: number): multiviewGrid => {
	if (count <= 1) return { columns: 1, rows: 1, span: 1 };
	if (count === 2) return { columns: 2, rows: 1, span: 1 };
	if (count === 3) return { columns: 3, rows: 2, span: 2 };
	if (count === 4) return { columns: 4, rows: 3, span: 3 };
	if (count <= 6) return { columns: 3, rows: 3, span: 2 };
	return { columns: 4, rows: 4, span: 3 };
};

export const leavesCornerEmpty = (count: number): boolean => {
	const { columns, rows, span } = multiviewGridFor(count);
	return columns * rows - span * span > count - 1;
};

const railCells = ({ columns, rows, span }: multiviewGrid): gridPlacement[] => {
	const cells: gridPlacement[] = [];
	for (let row = 1; row <= span; row++) cells.push({ column: String(columns), row: String(row) });
	for (let row = span + 1; row <= rows; row++) {
		for (let column = 1; column <= columns; column++) cells.push({ column: String(column), row: String(row) });
	}
	return cells;
};

const evenCell = ({ columns }: multiviewGrid, index: number): gridPlacement => ({
	column: String(index % columns + 1),
	row: String(Math.floor(index / columns) + 1),
});

export const placeBoxes = (shownIds: readonly string[], featuredId: string | null): Map<string, gridPlacement> => {
	const grid = multiviewGridFor(shownIds.length);
	if (grid.span === 1) return new Map(shownIds.map((id, index) => [id, evenCell(grid, index)]));
	const featured = featuredId !== null && shownIds.includes(featuredId) ? featuredId : shownIds[0];
	const rail = railCells(grid);
	const placements = new Map<string, gridPlacement>();
	let railIndex = 0;
	for (const id of shownIds) {
		if (id === featured) {
			placements.set(id, { column: `1 / span ${grid.span}`, row: `1 / span ${grid.span}` });
			continue;
		}
		const cell = rail[railIndex++];
		if (cell) placements.set(id, cell);
	}
	return placements;
};
