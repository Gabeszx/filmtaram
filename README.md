# Filmtáram – telepíthető app

Telepíthető (PWA) keret a Filmtáram Apps Script webapphoz: ikon, manifest és service worker,
az éles `/exec` telepítés beágyazva.

A filmek és a sorozatok külön fülön vannak. A táblázatban a Típus oszlop különbözteti meg őket (filmnél üres).

A filmadatok, a szereplők és a streamingkínálat a TMDB-ről jönnek, a közvetlen streaminglinkek a Wikidatáról.

A filmhez linkelt Drive-fájlt az appból át lehet nevezni, ehhez az Apps Script Drive-engedélyt kér.

Megnyitás: https://gabeszx.github.io/filmtaram/

Az appba a tulajdonos a Google-fiókjával lép be. A TMDB-kulcs és a tartalék jelszó az Apps Script script-tulajdonságai között van,
nem ebben a repóban. Az `apps-script` mappában az app kódja található, a saját filmlista nélkül.

Ha az éles telepítés azonosítója megváltozna, az `index.html`-ben lévő iframe linkjét kell átírni.
