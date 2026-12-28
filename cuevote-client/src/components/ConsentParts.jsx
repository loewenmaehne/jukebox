// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
import React, { useId } from "react";
import PropTypes from "prop-types";
import { Consent } from "../contexts/ConsentContext";
import { Language } from "../contexts/LanguageContext";
import { LEGAL_DATES, inWords } from "../constants/legalDates";

// A text with links in it: each {name} becomes the link that `links` holds
// for it.
function WithLinks({ text, links }) {
	return text.split(/(\{\w+\})/).map((part) => {
		const link = links[part.slice(1, -1)];
		return link
			? <a key={part} href={link.href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 transition-colors duration-150 hover:text-ink">{link.label}</a>
			: part;
	});
}

/** What loading YouTube means for the visitor, and that they can take it back. */
export function YouTubeDetails({ className = "" }) {
	const { t } = Language.useLanguage();
	return (
		<p className={`text-xs leading-relaxed text-ink-2 ${className}`}>
			<WithLinks
				text={t('consent.details')}
				links={{ googlePolicy: { href: 'https://policies.google.com/privacy', label: t('consent.googlePolicy') } }}
			/>{' '}
			{t('consent.withdraw')}
		</p>
	);
}

/**
 * The box that lets YouTube load, empty at first, and what it means. Apart
 * from the button: whoever presses a button to take part does not consent to
 * anything else with it (CJEU C-673/17). `optional`: the button works without.
 */
export function YouTubeBox({ checked, onChange, optional = false }) {
	const { t, language } = Language.useLanguage();
	const { isReturning } = Consent.useConsent();
	const details = useId();
	return (
		<div className="space-y-2 text-left">
			{isReturning && (
				<p className="text-sm leading-relaxed text-ink-2">
					{t('consent.changed', { date: inWords(LEGAL_DATES.terms, language) })}
				</p>
			)}
			<label className="flex cursor-pointer items-start gap-3 text-[15px] leading-snug text-ink">
				<input
					type="checkbox"
					checked={checked}
					onChange={(event) => onChange(event.target.checked)}
					aria-describedby={details}
					className="mt-0.5 h-5 w-5 flex-none accent-accent"
				/>
				<span>{t('consent.box')}{optional && <span className="text-ink-2"> {t('consent.optional')}</span>}</span>
			</label>
			<div id={details} className="pl-8"><YouTubeDetails /></div>
		</div>
	);
}

YouTubeBox.propTypes = {
	checked: PropTypes.bool.isRequired,
	onChange: PropTypes.func.isRequired,
	optional: PropTypes.bool,
};

/** What else a press on the button means. `words`: "join" or "accept", as the button says. */
export function AgreeLine({ words, className = "" }) {
	const { t } = Language.useLanguage();
	return (
		<p className={`text-xs leading-relaxed text-ink-2 ${className}`}>
			<WithLinks
				text={t(words === 'join' ? 'consent.agreeByJoining' : 'consent.agreeByAccepting')}
				links={{
					terms: { href: '/legal?tab=terms', label: t('consent.terms') },
					policy: { href: '/legal?tab=privacy', label: t('consent.policy') },
				}}
			/>
		</p>
	);
}

AgreeLine.propTypes = {
	words: PropTypes.oneOf(['join', 'accept']).isRequired,
	className: PropTypes.string,
};
