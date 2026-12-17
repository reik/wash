-- Reading stored photos (vault/features/photo-upload.md).
-- The plant-photos bucket is private. The app shows a photo through a signed
-- URL, and the storage service only signs a path the caller is allowed to read.
-- This lets a plant's owner read an object once its photo row has passed the
-- image check. Visitors and other owners get nothing; public viewing is F4.
-- Uploads stay with the create-photo function (service role): there is no
-- insert, update or delete policy here.

create policy plant_photos_owner_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'plant-photos'
    and exists (
      select 1
      from public.photos p
      join public.plants pl on pl.id = p.plant_id
      where p.storage_path = storage.objects.name
        and p.moderation_status = 'pass'
        and pl.owner_id = (select auth.uid())
    )
  );
