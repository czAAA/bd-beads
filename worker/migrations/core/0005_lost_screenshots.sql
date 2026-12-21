-- Ticket 1430: how many Reports of each UTC day arrived without the screenshot they carried, because GitHub didn't store
-- it; the watchdog alerts from the first one.
ALTER TABLE feedback_days ADD COLUMN lost_screenshots INTEGER NOT NULL DEFAULT 0;
