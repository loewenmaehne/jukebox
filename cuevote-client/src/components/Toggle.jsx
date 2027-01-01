// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
import React from "react";
import PropTypes from "prop-types";

// A switch: orange when on. Named for screen readers by the text beside it
// (`labelledBy`); a <label> there can also point at it (`id`), so that a tap
// on the words switches too.
export function Toggle({ on, onChange, labelledBy, id }) {
	return (
		<button
			type="button"
			role="switch"
			id={id}
			aria-checked={on}
			aria-labelledby={labelledBy}
			onClick={(event) => {
				event.stopPropagation();
				onChange(!on);
			}}
			className={`cv-hit relative inline-flex h-6 w-11 flex-none cursor-pointer items-center rounded-full transition-colors duration-150 ${on ? "bg-accent" : "bg-ink/20"}`}
		>
			<span className={`inline-block h-4 w-4 rounded-full bg-white transition-transform duration-150 ease-cv ${on ? "translate-x-6" : "translate-x-1"}`} />
		</button>
	);
}

Toggle.propTypes = {
	on: PropTypes.bool,
	onChange: PropTypes.func.isRequired,
	labelledBy: PropTypes.string,
	id: PropTypes.string,
};
