// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
import { useCallback, useEffect, useRef } from 'react';
import { isCovered } from '../utils/arrowFocus';

// Nobody reads a question and answers it in less than this.
export const MOMENT_MS = 800;

const isIn = (rect, { clientX, clientY }) => clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;

/**
 * For whatever asks for a consent: a press in the moment it comes up was meant
 * for what was there before (the second half of a double click, a tap on its
 * way), and is no consent. Neither is a key that presses what a window hides
 * (Tab goes there too), in the moment after it has closed that window, or that
 * is still held. Returns a function that says, for the event of a press,
 * whether it does not count.
 *
 * `button`, for one that gives the consent with a single press: a press beside
 * it may have closed a window that lay over it, so it has just come up again.
 * `place`, what the button lies in: with its size the button moves, maybe
 * under a finger. A press then only counts where the button was before, too.
 */
export function useTooSoon({ button, place } = {}) {
	const cameAt = useRef(0);
	const moved = useRef({ at: -MOMENT_MS, from: null });
	const isHeld = useRef(false);

	const comeUp = useCallback(() => {
		cameAt.current = performance.now();
	}, []);

	useEffect(() => {
		comeUp();

		// Enter presses again and again while it is held, Space once.
		const onKey = (event) => {
			isHeld.current = event.repeat && event.key === 'Enter';
			if (isCovered(document.activeElement)) comeUp();
		};
		window.addEventListener('keydown', onKey, true);
		window.addEventListener('keyup', onKey, true);
		return () => {
			window.removeEventListener('keydown', onKey, true);
			window.removeEventListener('keyup', onKey, true);
		};
	}, [comeUp]);

	useEffect(() => {
		const element = button?.current;
		if (!element) return undefined;

		// Not "pointerdown": scrolling begins with one too.
		const onPress = ({ target }) => {
			if (!element.contains(target)) comeUp();
		};
		window.addEventListener('pointerup', onPress, true);

		let last = element.getBoundingClientRect();
		const observer = new ResizeObserver(() => {
			const next = element.getBoundingClientRect();
			if (next.top !== last.top || next.left !== last.left) moved.current = { at: performance.now(), from: last };
			last = next;
		});
		if (place?.current) observer.observe(place.current);

		return () => {
			window.removeEventListener('pointerup', onPress, true);
			observer.disconnect();
		};
	}, [button, place, comeUp]);

	return useCallback((event) => {
		const now = performance.now();
		if (now - cameAt.current < MOMENT_MS) return true;
		// A key presses what has the focus, wherever it lies (detail 0).
		if (!event?.detail) return isHeld.current || isCovered(event?.currentTarget);
		return now - moved.current.at < MOMENT_MS && !isIn(moved.current.from, event);
	}, []);
}
