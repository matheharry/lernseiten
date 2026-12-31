# Lernseiten

Interaktive Lernseiten für Unterrichtseinheiten, geordnet nach Fach und Schulstufe.

Startseite: https://matheharry.github.io/lernseiten/

## Aufbau

```
<fach>/<schulstufe>/<seite>.html
```

Beispiel: `mathematik/schulstufe5/Geometrie Grundlagen.html`

Die Startseite (`index.html`) liest die Dateiliste automatisch über die
GitHub-API. Neue Seiten erscheinen dort ohne Änderung an der Startseite.

## Bedienung

- Die Übersicht zeigt alle Seiten gruppiert nach Fach und Schulstufe.
- Ein Klick auf eine Seite öffnet sie eingebettet in der Hauptseite.
  Die Menüleiste oben bleibt sichtbar: Fach, Schulstufe, Lernseite und
  „Link kopieren“.
- Jede Seite hat einen eigenen Link, z.B.
  `https://matheharry.github.io/lernseiten/#/seite/mathematik/schulstufe5/Geometrie%20Grundlagen.html`

## Neue Seiten

Neue Lernseiten werden als HTML-Dateien im Schema `<fach>/<schulstufe>/<seite>.html`
in dieses Repository gelegt und übernommen. Die Startseite findet sie automatisch.
