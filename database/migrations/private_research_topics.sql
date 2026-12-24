-- Run ONCE on each existing PaperTrail database, before starting the new API.
-- Back up first. Old topics remain unowned (NULL) and invisible to all users.
USE papertrail;
-- Check that the original unique index is named topic_name before proceeding.
SHOW INDEX FROM research_topic;
ALTER TABLE research_topic ADD COLUMN owner_user_id INT NULL;
ALTER TABLE research_topic ADD CONSTRAINT uq_research_topic_owner_name UNIQUE (owner_user_id, topic_name);
ALTER TABLE research_topic DROP INDEX topic_name;
ALTER TABLE research_topic ADD CONSTRAINT fk_research_topic_owner FOREIGN KEY (owner_user_id) REFERENCES `user` (user_id) ON DELETE CASCADE;
-- Verify the migration and list legacy topics for manual ownership review.
SHOW CREATE TABLE research_topic;
SELECT topic_id, topic_name, owner_user_id FROM research_topic WHERE owner_user_id IS NULL;
-- No existing topic is automatically assigned to any account.
-- Optional: after verifying its rightful owner, set owner_user_id on that topic.
-- Leave uncertain/shared legacy topics unowned, or recreate them privately.
