// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
import React from "react";
import PropTypes from "prop-types";
import { Language } from '../contexts/LanguageContext';
import { textDirection } from "./programmeFormat";
import { musicVideoUrl, versionReason } from "../utils/otherVersion";

// Why a title plays in another version than its music video, and under it the
// way to that video on YouTube. `linked` is off where nobody follows a link:
// on a TV the sentence alone says where the video is.
export function VersionNote({ versionOf, linked = true, className = "" }) {
  const { t, language } = Language.useLanguage();
  const reason = versionReason(versionOf, t);
  return (
    // The app does not turn for Arabic and Hebrew: the sentence, with the word
    // YouTube in it, and its link take their direction here. They stay under
    // the words they belong to, so the box is only as wide as they are.
    <div dir={textDirection(language)} className={`w-fit max-w-full ${className}`}>
      {reason && <p className="text-balance text-[13px] leading-5 text-ink-2">{reason}</p>}
      {linked && (
        <a
          href={musicVideoUrl(versionOf)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(event) => event.stopPropagation()}
          className="cv-hit mt-1.5 inline-block text-sm text-ink underline decoration-ink-3 underline-offset-4 transition-colors duration-150 hover:decoration-ink"
        >
          {t('track.watchMusicVideo')}
        </a>
      )}
    </div>
  );
}

VersionNote.propTypes = {
  versionOf: PropTypes.shape({ videoId: PropTypes.string, code: PropTypes.string }).isRequired,
  linked: PropTypes.bool,
  className: PropTypes.string,
};
