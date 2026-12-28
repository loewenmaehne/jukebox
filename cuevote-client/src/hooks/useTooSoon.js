// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
import { useCallback, useEffect, useRef } from 'react';

// Nobody reads a question and answers it in less than this.
const MOMENT_MS = 500;

/**
 * For whatever asks for a consent: a press in the moment it comes up was meant
 * for what was there before (the second half of a double click, a tap on its
 * way), and is no consent. Returns a function that says whether that moment is
 * still on.
 *
 * `canBeCovered`: windows open and close over it. A press right after another
 * one then counts as the second half of a double click that closed one.
 */
export function useTooSoon({ canBeCovered = false } = {}) {
	const moment = useRef(0);

	useEffect(() => {
		let last = performance.now();
		moment.current = last;
		if (!canBeCovered) return undefined;
		const onPress = () => {
			moment.current = last;
			last = performance.now();
		};
		// Not "pointerdown": scrolling begins with one too.
		window.addEventListener('pointerup', onPress, true);
		return () => window.removeEventListener('pointerup', onPress, true);
	}, [canBeCovered]);

	return useCallback(() => performance.now() - moment.current < MOMENT_MS, []);
}
