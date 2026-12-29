// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
import React, { useRef } from 'react';
import PropTypes from 'prop-types';
import { Language } from '../contexts/LanguageContext';
import { useTooSoon } from '../hooks/useTooSoon';

/**
 * A guest's switch for what an Apple Music channel loads from Apple: cover art
 * and previews. Until it is pressed the channel loads nothing from Apple.
 * `layout`: "bar" above the playlist, "card" inside the preview window.
 * Neither is ever cut off: higher than its place (large text, a long
 * language on a small phone), it scrolls there.
 */
export function AppleContentNotice({ onAccept, layout = 'bar' }) {
	const { t } = Language.useLanguage();
	const button = useRef(null);
	const isTooSoon = useTooSoon({ button });
	const isCard = layout === 'card';

	return (
		<div className={isCard
			? 'cv-apple-note mx-auto max-h-full max-w-sm space-y-4 overflow-y-auto overscroll-contain p-4 text-center sm:p-6'
			: 'max-h-[60%] flex-none overflow-y-auto overscroll-contain border-b border-line bg-card px-4 py-2'}
		>
			{/* Where the button would squeeze the text beside it, it goes under it. */}
			<div className={isCard ? 'space-y-4' : 'mx-auto flex max-w-3xl flex-wrap items-center justify-end gap-x-3 gap-y-2'}>
				<p className={`${isCard ? 'text-sm' : 'flex-1 basis-44 text-xs'} leading-snug text-ink-2`}>
					{t('appleMusic.contentNotice')} {t('consent.withdraw')}{' '}
					<a href="/legal?tab=privacy" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 transition-colors duration-150 hover:text-ink">
						{t('join.policy')}
					</a>
				</p>
				<button
					ref={button}
					type="button"
					onClick={(event) => isTooSoon(event) || onAccept()}
					className="cv-btn cv-btn-accent cv-hit h-auto min-h-9 max-w-full shrink-0 py-1.5 font-semibold"
				>
					{t('appleMusic.contentAccept')}
				</button>
			</div>
		</div>
	);
}

AppleContentNotice.propTypes = {
	onAccept: PropTypes.func.isRequired,
	layout: PropTypes.oneOf(['bar', 'card']),
};
