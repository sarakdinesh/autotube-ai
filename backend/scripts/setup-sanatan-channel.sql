DELETE FROM channels WHERE channel_name = 'Test Channel';

INSERT INTO channels (
  id,
  user_id,
  channel_name,
  channel_id,
  niche,
  language,
  status,
  upload_schedule,
  branding_assets,
  created_at,
  updated_at
)
SELECT
  'sanatan_amrit_01',
  u.id,
  'Sanatan Amrit',
  '@SanatanAmrit-AA',
  'Spiritual',
  'hi',
  'ACTIVE',
  '0 8 * * *',
  '{"youtubeUrl":"https://www.youtube.com/@SanatanAmrit-AA","youtubeHandle":"@SanatanAmrit-AA"}'::jsonb,
  NOW(),
  NOW()
FROM users u
WHERE u.email = 'demo@autotube.local'
  AND NOT EXISTS (SELECT 1 FROM channels WHERE channel_name = 'Sanatan Amrit');

SELECT channel_name, channel_id, niche, language FROM channels;
