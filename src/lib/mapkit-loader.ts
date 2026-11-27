/* Browser-only loader for Apple MapKit JS. Call from effects or event handlers only. */
type MapkitGlobal = any; // eslint-disable-line @typescript-eslint/no-explicit-any

let ready: Promise<MapkitGlobal> | null = null;

export function loadMapkit(getToken: () => Promise<string>): Promise<MapkitGlobal> {
  if (ready) return ready;
  ready = new Promise((resolve, reject) => {
    const w = window as unknown as Record<string, unknown>;
    w["initRowbirdMapKit"] = () => {
      const mk = w["mapkit"] as MapkitGlobal;
      mk.init({
        authorizationCallback: (done: (t: string) => void) => {
          getToken().then(done).catch(() => done(""));
        },
      });
      resolve(mk);
    };
    const s = document.createElement("script");
    s.src = "https://cdn.apple-mapkit.com/mk/5.x.x/mapkit.core.js";
    s.crossOrigin = "anonymous";
    s.async = true;
    s.dataset["callback"] = "initRowbirdMapKit";
    s.dataset["libraries"] = "map,annotations,services,look-around";
    s.onerror = () => { ready = null; reject(new Error("Couldn't load Apple Maps")); };
    document.head.appendChild(s);
  });
  return ready;
}

export async function findPlace(mk: MapkitGlobal, query: string): Promise<{ lat: number; lng: number } | null> {
  return new Promise((resolve) => {
    new mk.Search().search(query, (err: unknown, data: { places?: { coordinate: { latitude: number; longitude: number } }[] }) => {
      const c = !err ? data?.places?.[0]?.coordinate : undefined;
      resolve(c ? { lat: c.latitude, lng: c.longitude } : null);
    });
  });
}
