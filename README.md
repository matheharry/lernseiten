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

