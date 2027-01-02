// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert

const holdsFrame = (row) => !!row.querySelector('iframe');

/**
 * Which of these may stay where they are, so that the others find their places
 * around them: the longest run that is in order already. One that is `heavy`
 * counts for more than all that are not.
 *
 * @param {{ to: number, heavy: boolean }[]} items in the order they have now;
 *   `to` is the place each one gets
 * @returns {Set<number>} their places in `items`
 */
export function whichStay(items) {
	const runs = [];
	let best = null;
	items.forEach(({ to, heavy }, index) => {
		const before = runs.reduce((most, run) => (items[run.index].to < to && run.weight > (most?.weight ?? 0) ? run : most), null);
		const run = { index, before, weight: (before?.weight ?? 0) + (heavy ? items.length : 1) };
		runs.push(run);
		if (run.weight > (best?.weight ?? 0)) best = run;
	});
	const stay = new Set();
	for (let run = best; run; run = run.before) stay.add(run.index);
	return stay;
}

/**
 * Puts the rows of a list (its children with `data-reorder-id`) into the order
 * of `ids`, with as few of them moved as possible, and one that holds a frame
 * only where nothing else helps. Where the browser can, a row moves without
 * leaving the page (moveBefore), and its frame stays as it is.
 */
export function inNewOrder(list, ids) {
	const places = new Map(ids.map((id, place) => [id, place]));
	const rows = [...list.children].filter((row) => places.has(row.dataset.reorderId));
	const items = rows.map((row) => ({ row, to: places.get(row.dataset.reorderId), heavy: holdsFrame(row) }));
	const stay = whichStay(items);
	const moved = new Set(items.filter((_item, index) => !stay.has(index)).map((item) => item.row));
	const focused = document.activeElement;
	// Nothing but the rows comes after them: from the last one up.
	let next = null;
	for (const { row } of items.sort((a, b) => b.to - a.to)) {
		if (moved.has(row)) {
			if (list.moveBefore) list.moveBefore(row, next);
			else Node.prototype.insertBefore.call(list, row, next);
		}
		next = row;
	}
	// A row that leaves the page for its move loses the focus.
	if (focused !== document.activeElement && list.contains(focused)) focused.focus({ preventScroll: true });
}
