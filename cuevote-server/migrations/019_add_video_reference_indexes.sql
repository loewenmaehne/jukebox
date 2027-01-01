-- The daily renewal (youtube-renewal.js) deletes rows of `videos`. For each of
-- them SQLite looks whether a library or a search still names it, and without
-- these it reads both tables from end to end every time.
CREATE INDEX idx_room_history_video_id ON room_history(video_id);
CREATE INDEX idx_search_cache_video_id ON search_cache(video_id);
