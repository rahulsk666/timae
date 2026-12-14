-- Local development seed. Runs on `supabase db reset` only; never
-- applied to a linked project.
--
-- The release rows keep the update gate usable while developing. Store
-- URLs are placeholders until the app is published.

insert into public.app_releases (
  platform,
  latest_version,
  latest_build,
  min_supported_version,
  min_supported_build,
  store_url,
  update_message,
  force_message,
  is_active
)
values
  (
    'ios',
    '1.0.0',
    1,
    '1.0.0',
    1,
    'https://apps.apple.com/app/timae',
    'A new version of Timae is available.',
    'Please update Timae to keep your data in sync.',
    true
  ),
  (
    'android',
    '1.0.0',
    1,
    '1.0.0',
    1,
    'https://play.google.com/store/apps/details?id=com.timae.app',
    'A new version of Timae is available.',
    'Please update Timae to keep your data in sync.',
    true
  )
on conflict (platform) do nothing;
