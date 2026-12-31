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

## Seiten aktualisieren

Die Quelldateien liegen in den OneDrive-Ordnern:

- `D:\OneDrive - MS Premstätten\Mathematik\Lernseiten`
- `D:\OneDrive - MS Premstätten\Physik\Lernseiten`

Im übergeordneten Ordner `E:\Matheharry Lernseiten` die Datei
`Lernseiten aktualisieren.cmd` doppelklicken. Sie kopiert neue und
geänderte Dateien in dieses Repository und lädt sie hoch.

Alternativ:

```powershell
python "E:\Matheharry Lernseiten\sync_lernseiten.py"
```
