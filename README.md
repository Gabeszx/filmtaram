# Filmtáram – telepíthető app

Telepíthető (PWA) keret a Filmtáram Apps Script webapphoz: ikon, manifest és service worker,
az éles `/exec` telepítés beágyazva.

Megnyitás: https://gabeszx.github.io/filmtaram/

Az app jelszót kér. A TMDB-kulcs és a jelszó az Apps Script script-tulajdonságai között van,
nem ebben a repóban. Az `apps-script` mappában az app kódja található, a saját filmlista nélkül.

Ha az éles telepítés azonosítója megváltozna, az `index.html`-ben lévő iframe linkjét kell átírni.
