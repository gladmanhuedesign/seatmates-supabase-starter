# Stadium photo checks

The `Monthly stadium photo check` workflow runs on the first day of each month at 06:00 UTC. It can also be run from GitHub Actions with **Run workflow**. It checks one team per authenticated request, including both interior and exterior views.

## Activate

1. Publish the photo endpoint at `https://rowbird.app/api/public/stadium-photo-refresh`.
2. In the connected GitHub repository, open **Settings → Secrets and variables → Actions**.
3. Add the repository secret `STADIUM_PHOTO_REFRESH_SECRET` using the same value saved in the project's secret form. If the value was not copied, replace the project secret and repository secret together using the secure secret form; never put it in a file or commit.
4. Enable Actions if disabled, and run **Monthly stadium photo check** once to verify it.

The workflow must be on the repository's default branch for scheduled runs. GitHub can delay scheduled runs, and can disable inactive public-repository schedules. Review workflow failures in Actions.

## Review

In **Admin → Stadium photos**, filter **Awaiting review**. Compare the current photo with its suggestion, then **Approve** or **Dismiss**. Monthly checks never replace an existing photo automatically. Missing images can be filled on initial import. Uploads require credit, venue and reuse permission; Creative Commons uploads also require source/license links.

Images live in the private `stadium-photos` Supabase bucket. Public delivery is restricted to image paths catalogued in public photo metadata; it cannot read avatars or arbitrary storage files. Historical image paths and credits are retained to keep previously cached URLs working. Metadata is cached on devices for up to 24 hours; approval/upload clears the reviewing admin's cache immediately.

If Commons is unavailable or a candidate lacks a supported reusable license, the current photo is kept and the Admin row shows the failed check. Existing outside-photo fallback remains available for venues without stored photos.