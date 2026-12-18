import { findStadiumPhoto, type StadiumPhoto } from "./stadium-photo.server";

const HOME_TEAMS = [
  "Chicago Cubs", "Boston Red Sox", "San Francisco Giants", "Pittsburgh Pirates",
  "Detroit Tigers", "Los Angeles Dodgers", "Detroit Red Wings", "Montreal Canadiens",
  "Seattle Kraken", "Golden State Warriors", "Detroit Pistons", "Denver Nuggets",
];

/** Shared by the marketing hero and the native app's public photo endpoint. */
export async function loadHomeStadiumPhotos(): Promise<StadiumPhoto[]> {
  const found = await Promise.all(HOME_TEAMS.map((team) => findStadiumPhoto(team).catch(() => null)));
  return found.filter((photo): photo is StadiumPhoto => !!photo);
}

export async function homeStadiumPhotosResponse(): Promise<Response> {
  const photos = (await loadHomeStadiumPhotos()).map((photo) => ({
    venue: photo.venue,
    credit: photo.credit,
    license: photo.license,
    licenseUrl: photo.licenseUrl ?? "",
    source: photo.source,
    url: new URL(photo.url, "https://rowbird.app").toString(),
  }));
  return Response.json({ photos }, {
    headers: { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" },
  });
}
