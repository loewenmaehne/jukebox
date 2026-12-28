// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert

// A TV remote has arrow keys and no Tab. On a screen with a few controls they
// walk through everything that takes the focus, in reading order: down and
// right to the next one, up and left to the one before.

const STEPS = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };

const reachable = (element) => [...element.querySelectorAll('a[href], button:not(:disabled), input:not(:disabled)')]
	.filter((control) => control.getClientRects().length > 0 && getComputedStyle(control).visibility !== 'hidden');

/**
 * Moves the focus inside `element`, which scrolls what it holds, for an arrow
 * key. With the focus nowhere yet, it goes to `first`. Answers whether the key
 * was one of them.
 */
export function stepFocus(element, event, first = null) {
	const step = STEPS[event.key];
	if (!element || !step || event.altKey || event.ctrlKey || event.metaKey) return false;
	const controls = reachable(element);
	const at = controls.indexOf(document.activeElement);
	const next = at < 0 ? (controls.includes(first) ? first : controls[0]) : controls[at + step];
	if (next) {
		event.preventDefault();
		next.focus();
		return true;
	}
	// Past the last control the browser scrolls on, so that the top and the
	// end stay in reach on a low screen. Nothing else moves.
	const isVertical = event.key === 'ArrowUp' || event.key === 'ArrowDown';
	const left = step < 0 ? element.scrollTop : element.scrollHeight - element.clientHeight - element.scrollTop;
	if (!isVertical || left < 1) event.preventDefault();
	return true;
}

export const isFocusNowhere = () => !document.activeElement || document.activeElement === document.body;

/** Whether something lies over the middle of this element, as a dialog or a page on top of it does. */
export function isCovered(element) {
	// The first line: the middle of a link that wraps is other text.
	const box = element?.getClientRects()[0];
	const top = box?.width ? document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2) : null;
	return !!top && !element.contains(top);
}

/** Whether the browser rings this element: keys have moved the focus, not a finger or the mouse. */
export function showsFocus(element) {
	try {
		return element.matches(':focus-visible');
	} catch {
		// A browser that cannot say: better a ring too many.
		return true;
	}
}

/**
 * Whether the keys may start at a card that has just come: not on a phone or
 * a tablet, which has a finger and no keys, and not away from a field
 * somebody writes in or from the box of another card.
 */
export const mayTakeFocus = () => !window.matchMedia?.('(hover: none) and (pointer: coarse)').matches
	&& !document.activeElement?.matches('input, textarea, [contenteditable="true"]');
