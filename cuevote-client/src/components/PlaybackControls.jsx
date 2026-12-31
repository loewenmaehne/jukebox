// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
import React, { useId, useState, useEffect, useRef, useLayoutEffect } from "react";
import PropTypes from "prop-types";
import { Pause, Play, Volume2, VolumeX, Maximize2, Minimize2, ChevronUp, ChevronDown, ListMusic } from "lucide-react";
import { deviceDetection } from '../utils/deviceDetection';
import { Language } from '../contexts/LanguageContext';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { VersionNote } from "./VersionNote";
import { VERSION_NOTE_MS } from "../utils/otherVersion";

export function PlaybackControls({
  isPlaying,
  // Without it there is no Play button: nothing plays on this device.
  onPlayPause,
  progress,
  currentTrack,
  activeChannel,
  isMuted,
  onMuteToggle,
  volume,
  onVolumeChange,
  isCinemaMode = false,
  onToggleCinemaMode,
  onVisibilityChange,
  isOwner = false,
  onSeek,
  onHeightChange,
  canShowControls = true,
  isQueueMinimized = true,
  onQueueToggle,
  upcomingCount = 0,
  // On phones the bar is part of the room's column, above the suggest field,
  // instead of floating over the bottom edge.
  docked = false,
  // The mute button and the volume slider. Off where they would change
  // nothing that is heard.
  showVolume = true,
  // Shown in cinema mode too, without fading out: the Play button is the
  // next thing to press (a block that waits to be switched on).
  stayShown = false,
}) {
  const [isHovered, setIsHovered] = useState(false);
  const [tempVisible, setTempVisible] = useState(false);
  const hideTimeoutRef = useRef(null);
  const progressBarRef = useRef(null);
  const overlayRef = useRef(null);
  const isHoveredRef = useRef(false);
  const { t } = Language.useLanguage();
  // The title plays in another version than its music video. The bar says so
  // itself: in the room's player view the title that plays has no row.
  const versionOf = currentTrack?.versionOf;
  // The id of the title whose reason is open, so the next title starts closed.
  const [noteFor, setNoteFor] = useState(null);
  const noteOpen = !!versionOf && noteFor === currentTrack.id;
  const noteId = useId();
  // In cinema mode nobody taps (a TV), so there the bar gives the reason in
  // full and stays long enough to read it. Not in a low window, a phone on its
  // side: with the sentence the bar would be higher than the room has room for
  // (canShowControls in RoomBody.jsx) and would not show at all. There it says
  // so in two words and stays as long as for any title. A TV's window is
  // 540 px high or more. One answer for the sentence and the time: they
  // cannot drift apart.
  const isLowWindow = useMediaQuery('(max-height: 499px)');
  const saysWhy = !!versionOf && isCinemaMode && !isLowWindow;
  const saysItShort = !!versionOf && isCinemaMode && isLowWindow;

  // Function to show controls temporarily (e.g. on video start or mouse leave)
  const activateTemporaryVisibility = (ms = 3000) => {
    if (isHoveredRef.current) return; // Don't hide if hovered (checked via Ref for sync access)
    setTempVisible(true);
    if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    hideTimeoutRef.current = setTimeout(() => {
      setTempVisible(false);
    }, ms);
  };

  // Show temporarily when track changes. Longer where the bar gives the
  // reason for another version: two sentences to read from a distance.
  useEffect(() => {
    if (currentTrack) {
      activateTemporaryVisibility(saysWhy ? VERSION_NOTE_MS : 3000);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTrack?.id]);

  // Clean up timeout
  useEffect(() => {
    return () => {
      if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    };
  }, []);

  const handleMouseEnter = () => {
    if (deviceDetection.isMobile()) return; // Disable hover logic on mobile
    setIsHovered(true);
    isHoveredRef.current = true;
    setTempVisible(true); // Keep it visible without timeout while hovered
    if (hideTimeoutRef.current) {
      clearTimeout(hideTimeoutRef.current);
    }
  };

  const handleMouseLeave = () => {
    if (deviceDetection.isMobile()) return; // Disable hover logic on mobile
    setIsHovered(false);
    isHoveredRef.current = false;
    activateTemporaryVisibility(); // Start timeout once mouse leaves
  };

  const handleTouchInteraction = () => {
    // On mobile, explicit touch resets the timer to keep controls visible
    activateTemporaryVisibility();
  };



  // Calculate visibility before using it in effects
  const shouldShow = (!isCinemaMode || isHovered || tempVisible || stayShown) && canShowControls;

  // Notify parent of visibility changes
  useEffect(() => {
    if (onVisibilityChange) {
      onVisibilityChange(shouldShow);
    }
  }, [shouldShow, onVisibilityChange]);

  // Handle window blur (e.g. clicking into iframe) as a "leave" event
  useEffect(() => {
    const handleWindowBlur = () => {
      if (isHovered) {
        handleMouseLeave();
      }
    };
    window.addEventListener("blur", handleWindowBlur);
    return () => window.removeEventListener("blur", handleWindowBlur);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHovered]);

  const percentageAt = (e) => {
    const rect = progressBarRef.current.getBoundingClientRect();
    return Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
  };

  // Where a drag along the bar stands. Dragging only moves the bar; the seek
  // goes out once, when the drag ends. Seeking on every move sent dozens of
  // seeks a second, up to the server's rate limit, and made the Apple player
  // seek on each (Nov. 2026).
  //
  // The pointer is captured for the drag: the bar is a few pixels high, and a
  // drag that left it on the way was dropped without a seek. A finger drags
  // the same way (18.11.2026).
  const [dragPercent, setDragPercent] = useState(null);
  const draggingRef = useRef(false);
  const canSeek = isOwner && !!onSeek;

  const handlePointerDown = (e) => {
    if (!canSeek || (e.pointerType === 'mouse' && e.button !== 0)) return;
    draggingRef.current = true;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* the drag still ends on the bar */ }
    setDragPercent(percentageAt(e));
  };

  const handlePointerMove = (e) => {
    if (draggingRef.current) setDragPercent(percentageAt(e));
  };

  const handlePointerUp = (e) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setDragPercent(null);
    onSeek(percentageAt(e));
  };

  const handlePointerCancel = () => {
    draggingRef.current = false;
    setDragPercent(null);
  };


  const footerRef = useRef(null);

  // Measure Footer Height for App Layout
  useLayoutEffect(() => {
    if (!footerRef.current) return;

    const updateHeight = () => {
      if (footerRef.current && onHeightChange) {
        // Rounded up: rounded down, it would lie over the video's last pixels.
        onHeightChange(Math.ceil(footerRef.current.getBoundingClientRect().height));
      }
    };

    // Initial measure
    updateHeight();

    const observer = new ResizeObserver(updateHeight);
    observer.observe(footerRef.current);

    return () => observer.disconnect();
  }, [onHeightChange, shouldShow]); // Re-run if visibility changes to ensure 0 or full height is reported

  return (
    <>


      {isCinemaMode && (
        <div
          ref={overlayRef}
          className="fixed bottom-0 left-0 w-full h-2 z-[60] bg-transparent"
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          onTouchStart={handleTouchInteraction}
        />
      )}
      <footer
        ref={footerRef}
        className={`w-full bg-page/95 backdrop-blur-md border-t border-line px-4 pt-3 flex flex-col gap-3 select-none md:px-6 ${docked
          ? 'relative flex-none pb-3 group-data-[tight]/room:hidden'
          : `fixed bottom-0 left-0 pb-[calc(0.75rem+env(safe-area-inset-bottom))] z-[70] transition-transform duration-300 ease-cv ${shouldShow ? 'translate-y-0' : 'translate-y-full'}`}`}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onTouchStart={handleTouchInteraction}
      >
        {/* Progress Bar. The owner seeks on it: the area that takes the
            pointer reaches above and below the line, which is too thin to hit
            with a finger, and takes no room in the layout. */}
        <div
          className={`relative -my-2.5 py-2.5 ${canSeek ? 'cursor-pointer touch-none' : ''}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
        >
          <div
            ref={progressBarRef}
            className="w-full bg-raised rounded-full h-1.5 overflow-hidden relative"
          >
            {/* Scaled, not resized: a width that changes every second would
                lay the bar out again each time. */}
            <div
              className={`h-1.5 w-full origin-left bg-accent ${dragPercent === null ? 'transition-transform duration-300 ease-linear' : ''}`}
              style={{ transform: `scaleX(${Math.max(0, Math.min(100, dragPercent ?? progress)) / 100})` }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            {onPlayPause && (
              <button
                onClick={(event) => {
                  event.stopPropagation();
                  onPlayPause();
                }}
                className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-accent text-accent-ink transition-[background-color,transform,opacity] duration-150 ease-cv hover:bg-[#fb8b3c] active:scale-95 disabled:opacity-50"
                disabled={!currentTrack}
                aria-label={isPlaying ? t('playlist.pause') : t('playlist.play')}
                title={isPlaying ? t('playlist.pause') : t('playlist.play')}
              >
                {isPlaying ? <Pause size={20} fill="currentColor" strokeWidth={0} /> : <Play size={20} fill="currentColor" strokeWidth={0} className="translate-x-px" />}
              </button>
            )}

            <div className="flex-1 min-w-0">
              {/* The title leads. That it is playing shows in the bar itself:
                  the pause button and the line that fills. */}
              <h3 dir="auto" className="cv-bidi truncate text-[15px] font-medium leading-5 text-ink" title={currentTrack?.title || undefined}>
                {currentTrack
                  ? (currentTrack.title || t('playlist.nowPlaying'))
                  : t('playlist.queueEmpty')}
              </h3>
              {/* Another version in a low cinema window: two words after the
                  channel, where they fit beside it. Where they do not, they
                  wrap, take no height and are cut off: this bar is never
                  higher than that of another title, nor its channel shorter. */}
              <div className={saysItShort ? "flex flex-wrap overflow-hidden" : undefined}>
                <p dir="auto" className="cv-bidi min-w-0 truncate text-[13px] leading-5 text-ink-2">
                  {currentTrack
                    ? [currentTrack.artist, activeChannel].filter(Boolean).join(' · ')
                    : t('playlist.addVideos')}
                </p>
                {saysItShort && (
                  <span className="h-0 flex-none whitespace-pre text-[13px] leading-5 text-ink-3">
                    <span aria-hidden="true">{' · '}</span>{t('track.otherVersion')}
                  </span>
                )}
              </div>
              {/* Another version: said under the title and the channel, which
                  stay as they are. In cinema mode, where the window has the
                  height, the reason stands here in full; outside cinema mode
                  a tap opens it below. */}
              {saysWhy && <VersionNote versionOf={versionOf} linked={false} />}
              {versionOf && !isCinemaMode && (
                <button
                  type="button"
                  aria-expanded={noteOpen}
                  aria-controls={noteId}
                  onClick={(event) => {
                    event.stopPropagation();
                    setNoteFor(noteOpen ? null : currentTrack.id);
                  }}
                  className="cv-hit flex max-w-full items-center gap-1 rounded-md text-left text-xs leading-5 text-ink-3 transition-colors duration-150 hover:text-ink-2"
                >
                  {/* Never cut short, unlike the title: half of these two
                      words would say nothing. */}
                  <span className="min-w-0 break-words">{t('track.otherVersion')}</span>
                  <ChevronDown size={14} aria-hidden="true" className={`flex-none transition-transform duration-200 ease-cv motion-reduce:transition-none ${noteOpen ? "rotate-180" : ""}`} />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 text-ink-2 flex-shrink-0">
            {showVolume && (
              <button
                onClick={(event) => {
                  event.stopPropagation();
                  onMuteToggle();
                }}
                className="cv-hit flex h-9 w-9 items-center justify-center rounded-lg transition-colors duration-150 hover:bg-raised hover:text-ink"
                disabled={!currentTrack}
                aria-label={isMuted ? t('playlist.unmute') : t('playlist.mute')}
                title={isMuted ? t('playlist.unmute') : t('playlist.mute')}
              >
                {isMuted ? <VolumeX size={20} /> : <Volume2 size={20} />}
              </button>
            )}
            {showVolume && !deviceDetection.isMobile() && (
              <input
                type="range"
                min="0"
                max="100"
                step="1"
                value={volume}
                onChange={onVolumeChange}
                aria-label={t('playlist.volume')}
                className={`mr-1 w-24 accent-[rgb(var(--cv-accent))] ${isMuted ? "opacity-50" : ""}`}
                onClick={(event) => event.stopPropagation()}
                disabled={!currentTrack}
              />
            )}
            {!isCinemaMode && onQueueToggle && (
              <button
                onClick={(event) => {
                  event.stopPropagation();
                  onQueueToggle();
                }}
                className={`flex h-9 items-center gap-1.5 rounded-lg px-2 transition-colors duration-150 hover:bg-raised hover:text-ink ${isQueueMinimized ? '' : 'bg-raised text-ink'}`}
                title={t('playlist.upNext')}
                aria-label={t('playlist.upNext')}
                aria-expanded={!isQueueMinimized}
              >
                <ListMusic size={18} />
                {upcomingCount > 0 && (
                  <span className="text-sm font-semibold tabular-nums text-ink">
                    {upcomingCount}
                  </span>
                )}
                {isQueueMinimized ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
            )}
            {onToggleCinemaMode && (!deviceDetection.isMobile() || deviceDetection.isTablet()) && (
              <button
                onClick={(event) => {
                  event.stopPropagation();
                  onToggleCinemaMode();
                }}
                className="cv-hit flex h-9 w-9 items-center justify-center rounded-lg transition-colors duration-150 hover:bg-raised hover:text-ink"
                aria-label={isCinemaMode ? t('playlist.exitCinemaMode') : t('playlist.cinemaMode')}
                title={isCinemaMode ? t('playlist.exitCinemaMode') : t('playlist.cinemaMode')}
              >
                {isCinemaMode ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
              </button>
            )}
          </div>
        </div>

        {/* The reason opens inside the bar, which grows by it: nothing may
            lie over the player. Closed, it takes no room, not even the gap. */}
        {versionOf && !isCinemaMode && (
          <div id={noteId} className={`-mt-3 grid transition-[grid-template-rows] duration-200 ease-cv motion-reduce:transition-none ${noteOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
            <div className="min-h-0 overflow-hidden" inert={!noteOpen}>
              <VersionNote versionOf={versionOf} className={`pt-3 ${onPlayPause ? "md:pl-14" : ""}`} />
            </div>
          </div>
        )}
      </footer>
    </>
  );
}

PlaybackControls.propTypes = {
  isPlaying: PropTypes.bool.isRequired,
  onPlayPause: PropTypes.func,
  progress: PropTypes.number.isRequired,
  currentTrack: PropTypes.object,
  activeChannel: PropTypes.string.isRequired,
  isMuted: PropTypes.bool.isRequired,
  onMuteToggle: PropTypes.func.isRequired,
  volume: PropTypes.number.isRequired,
  onVolumeChange: PropTypes.func.isRequired,
  isCinemaMode: PropTypes.bool,
  onToggleCinemaMode: PropTypes.func,
  onVisibilityChange: PropTypes.func,
  isOwner: PropTypes.bool,
  onSeek: PropTypes.func,
  onHeightChange: PropTypes.func,
  isQueueMinimized: PropTypes.bool,
  onQueueToggle: PropTypes.func,
  upcomingCount: PropTypes.number,
  docked: PropTypes.bool,
  showVolume: PropTypes.bool,
  stayShown: PropTypes.bool,
};
