# Fernfenster

Betreute Fernhilfe für zwei Personen. Die Person, die Hilfe erhält, wählt selbst aus, was sie zeigt. Die helfende Person kann auf dem Bild zeigen, markieren, schreiben und nach einer getrennten Freigabe die gemeinsame Notiz bedienen. Beide können jederzeit stoppen.

## Sofort starten

| Situation | Start |
| --- | --- |
| Einzeldatei per Doppelklick oder eigener statischer HTTPS-Host | [index.html](index.html) öffnen. Beide Seiten nutzen den manuellen Austausch. Keine Installation für den Browser. |
| Zwei Browser auf diesem eingerichteten Mac | Im Projektordner `npm run lokal` starten. In beiden Browsern [127.0.0.1:8787](http://127.0.0.1:8787/) öffnen. Der ausdrücklich gestartete lokale TURN-Dienst überbrückt Probleme mit der lokalen Adressauflösung. Mit Strg+C beenden. |
| Nur der Einladungsdienst auf diesem Rechner | Mit Node.js ab 22 `npm start` ausführen und dieselbe Adresse öffnen. Eine direkte Verbindung kann an Netz- oder Browserregeln scheitern. |
| Zwei getrennte Geräte | Die statische Datei auf beiden Seiten mit manuellem Austausch nutzen oder den gemeinsamen HTTPS-Dienst unten einrichten. Für getrennte Netze möglichst auf beiden Seiten eigenes TURN vor dem Start konfigurieren. |

Die HTML-Datei enthält die Anwendung, Bilder, Schrift, Icons, Lizenzen und den QR-Generator. Alle Dienste des Projekts laufen ausschließlich nach explizitem Start. Es gibt keinen voreingestellten öffentlichen Vermittlungsdienst und keine Konten. Der Browser entscheidet, welche Funktionen er unterstützt. „Browser prüfen“ fragt keine Geräteberechtigung an.

### Einladung in fünf Schritten

1. Vereinbart einen Rückruf über einen **bereits bekannten Kontaktweg**. Nimm keine überraschende Fernhilfe an. Öffne nur eine vertrauenswürdige Fernfenster-Seite.
2. **Hilfe erhalten** erstellt die Einladung. Link oder QR privat weitergeben. Alternativ die zehn Zeichen telefonisch übermitteln. Sie gelten maximal fünf Minuten. Eine Anfrage verbraucht die Einladung.
3. **Hilfe geben** öffnet die Einladung oder gibt den Code ein und klopft an. Die erste Person erlaubt den Verbindungsaufbau ausdrücklich. Unbekannte oder unerwartete Anfragen ablehnen, dann eine neue Einladung erzeugen.
4. Beide lesen einander alle zwölf Prüfzeichen am Telefon vor. Die Zeichen stammen aus den DTLS-Fingerabdrücken von Angebot und Antwort. Nur bei Übereinstimmung und bekannter Gegenstelle jeweils „Sitzung annehmen“ drücken. Die Zeichen allein belegen keinen Namen.
5. „Bildschirm teilen“ öffnet die Auswahl des Browsers. Möglichst nur einen Tab oder ein Fenster zeigen. Schließe vertrauliche Inhalte. Keine Passwörter oder Einmalcodes vorlesen. Die Gegenstelle kann selbst Kopien anfertigen.

**Manuell** wählen beide unter „Link und Code“ den manuellen Austausch oder öffnen die Einzeldatei direkt. Hilfe erhalten erstellt das Angebot. Die helfende Person fügt es vollständig ein, erstellt eine Antwort und sendet diese privat zurück. Die erste Person übernimmt die Antwort im selben offenen Fenster. Danach folgen Prüfzeichen und Annahme. Der Austausch enthält Netzadressen und kurzlebige SDP- und ICE-Daten. Beide Geräte brauchen annähernd richtige Uhren. Keine Veröffentlichung, keine URLs, keine Online-QR-Generatoren. Kopierte Inhalte selbst aus der Zwischenablage entfernen. Für die manuelle Signalisierung ist kein Server nötig. Die WebRTC-Verbindung selbst benötigt einen erreichbaren Netzwerkweg.

### In der Sitzung

- **Zeigen und Markieren** erfolgt auf dem empfangenen Bild. Auf beiden Seiten liegen die Markierungen relativ zur Bildfläche. Sie sitzen beim Skalieren an derselben relativen Stelle. Scrollt eine Anwendung ihren Inhalt oder ordnet ihn neu an, muss die Markierung neu gesetzt werden. Sie erscheint ausschließlich in Fernfenster. Mit „Löschen“ räumen beide auf.
- **Tastatur und Touch** unterstützen Tab, Eingabe, Leertaste und die Pfeiltasten im Bild. Umschalt vergrößert die Pfeilschritte. Mit Leertaste einen Punkt setzen. Im Zoom kann die helfende Person zum Verschieben wechseln. Vollbild nutzt eine fensterfüllende Ansicht, wenn das Browser-Vollbild fehlt.
- **Notiz** bleibt zunächst privat. „Bedienung freigeben“ übergibt den gesamten Text samt Auswahl und Scrollposition in Fernfenster. Die andere Seite erhält allein das Schreibrecht. Der Eigentümer sieht Änderungen und kann sie sofort mit „Widerrufen“ sperren. „Zurückgeben“ überträgt den letzten Stand zurück. Jede erneute Übergabe hat eine neue Kennung. Keine Maus- oder Tastatursteuerung des Rechners.
- **Sprache** beginnt mit einer Anfrage. Erst die Gegenseite und dann die anfragende Person erlauben ihr Mikrofon jeweils ausdrücklich. Die App beginnt erst nach beiden Zustimmungen mit der Sprachübertragung. Eine abgelehnte zweite Anfrage verwirft die schon vorbereitete erste Tonspur. Systemton wird nicht aufgenommen.
- **Dateien** bis 16 MiB einzeln anbieten. Vor der Annahme werden nur Kennung, Dateiname und Größe gesendet. Der Empfänger prüft die Byteanzahl und SHA-256 automatisch. Die Datei wird niemals automatisch geöffnet. Erst „Speichern“ löst den Download aus. „Verwerfen“ gibt Platz für die nächste Datei frei. Die Prüfsumme ist kein Virenschutz.
- **Stopp** oder **Alt + Umschalt + S** beendet die Sitzung. Das gilt auch beim browserseitigen Ende der Bildschirm- oder aktiven Mikrofonfreigabe. Die Notiz kann für sich allein widerrufen werden. Bei abruptem Verbindungsverlust greift zusätzlich eine 30-Sekunden-Überwachung, abhängig von der Ausführung der Browser-Timer. Nach einem Abbruch gibt es keine automatische Wiederaufnahme.

## Betrieb über HTTPS

### Statische Seite

Nur `index.html` ausliefern, zum Beispiel als Startseite eines internen HTTPS-Hosts. Es gibt keine nachzuladenden Ressourcen. Nutze als HTTP-Header `Content-Security-Policy: frame-ancestors 'none'`, `Cache-Control: no-store`, `Referrer-Policy: no-referrer` und `Permissions-Policy: camera=(), microphone=(self), display-capture=(self)`. Die Seite unverändert als UTF-8 ausliefern. Eingriffe von Optimierern in das eingebettete Skript können die CSP-Prüfsumme ungültig machen. Eine reine statische Seite verwendet den manuellen Austausch.

### Eigener Einladungsdienst

`server.mjs` benötigt Node.js ab 22 und die benachbarte `index.html`. Auf dem Server ist keine Paketinstallation erforderlich. Ein eigener vertrauenswürdiger HTTPS-Host mit gültigem Zertifikat ist Voraussetzung für getrennte Geräte im regulären Browserbetrieb. Fiktive Beispielkonfiguration für einen bestehenden TLS-Reverse-Proxy auf demselben Host

```sh
ORIGIN=https://hilfe.example PORT=8787 node server.mjs
```

Der Proxy leitet die Wurzel der Domain und `POST /signal` an `127.0.0.1:8787` weiter. Er muss den Original-Host und den Origin-Header erhalten. Deaktiviere Request- und Response-Body-Protokolle, Caches, Debug-Tracing und Weiterleitungen für die Signalisierung. Beschränke die Erreichbarkeit auf die vorgesehenen Benutzer und begrenze Anfragen auch am Proxy. Die lokale Begrenzung zählt bei einem Proxy dessen gemeinsame Adresse. Verwende eine Instanz, da alle Räume flüchtig im Prozess liegen. Für direkte TLS-Terminierung an einer bewusst freigegebenen Adresse ist beispielsweise folgende Konfiguration möglich

```sh
HOST=192.0.2.15 PORT=8443 ORIGIN=https://hilfe.example:8443 \
TLS_CERT=/etc/tls/fullchain.pem TLS_KEY=/etc/tls/private.key node server.mjs
```

Ersetze Beispielhost, Adresse und Dateipfade. Keine Schlüssel oder Zugangsdaten ins Projekt legen. Die Anmeldung am fremden Desktop bleibt getrennt. Das optionale `GUACAMOLE_URL=https://desktop.example/guacamole/` verlinkt nur die Startseite eines bereits autorisierten, eingerichteten [Apache-Guacamole-Gateways](https://guacamole.apache.org/doc/gug/using-guacamole.html) ohne Parameter, Tokens oder Anmeldedaten. Es gibt kein automatisches Laden. Die Freigaben, Mehrfaktoranmeldung und Abmeldung des Gateways gelten unabhängig. Fernfenster-Stopp beendet **keine separate Gateway-Sitzung**.

### Netzwerk und Grenzen

Ohne Netzwerkkonfiguration versucht der Browser eine direkte Verbindung. Selbst auf demselben Gerät kann die private mDNS-Adressauflösung der Browser scheitern. Die IP-Adresse kann für die Gegenstelle sichtbar werden. Unter **Netzwerk** kann jede Seite vor dem Start selbst festlegen, welche Infrastruktur sie verwendet.

| Option | Wirkung |
| --- | --- |
| STUN wie `stun:stun.example:3478` | Hilft dem Browser, seine erreichbare Adresse zu bestimmen. Keine garantierte Überbrückung von Firewalls. |
| TURN wie `turns:turn.example:5349?transport=tcp` | Reicht verschlüsselte WebRTC-Pakete weiter. Eigene kurzlebige TURN-Zugangsdaten verwenden. Der Betreiber sieht Netz- und Verkehrsdaten. „Nur über TURN“ schränkt lokale Kandidaten auf Relay ein. |
| Lokaler Komfortstart | Nur für zwei Browser auf **einem** vertrauenswürdigen Einzelplatzrechner. Nutzt coturn 4.19.2 auf Loopback. Die Adresse ist von anderen Geräten aus unbrauchbar. Nicht als Produktiv-Relay betreiben. |

Für den Komfortstart liegt auf dem eingerichteten Mac die lokal übersetzte, nicht eingecheckte coturn-Datei unter `.local/coturn-4.19.2/bin/turnserver`. Andere Checkouts benötigen für diesen optionalen Weg ein kompatibles coturn und `COTURN_PATH=/pfad/zu/turnserver npm run lokal`. Der Starter schränkt Peer-Adressen auf Loopback ein, erzeugt ein zufälliges Prozesspasswort und schließt coturn beim Beenden. Der lokale Testzugang erscheint kurzlebig in den Prozessargumenten von coturn und kann für lokale Nutzer mit Prozesseinsicht sichtbar sein. Keine fremden Zugangsdaten verwenden. Für andere Geräte die normale HTTPS-Variante nutzen.

**Wenn es hakt** prüfe zuerst auf beiden Seiten „Browser prüfen“. Fehlende Freigabe am Mobilgerät kann bedeuten, dass dort nur Hilfe geben, Notiz oder Chat möglich sind. Fehlende Mikrofon- oder Bildschirmrechte in Browser und System prüfen. Bei Verbindungsproblemen die gleiche HTTPS-Adresse auf beiden Seiten, richtige Uhrzeit und eigenes TURN prüfen. Für jeden Versuch eine neue Einladung erstellen. Das Browserfenster offen lassen.

### Datenschutz und Sicherheit

Der Einladungsdienst sieht Code, öffentliche Anklopfkennung, zufällige Rollen-Token, Zeitlimit und während des Aufbaus die SDP-Daten mit möglichen Netzadressen. Der Link enthält nur die öffentliche Anklopfkennung im Fragment. Das Fragment wird beim Öffnen entfernt. Wer es kennt, kann eine Einladung verbrauchen, aber keine Postfächer lesen. Code, Rollen-Token, Prüfzeichen, SDP und Medien stehen nicht im Link. Der Vermittler löscht beim Schließen oder beim Öffnen des Datenkanals. Abgelaufene Einträge sind gesperrt und werden spätestens beim nächsten Bereinigungslauf nach rund zehn Sekunden entfernt. Bei Netzverlust kann der Eintrag bis dahin bestehen bleiben.

Chats, Notiz, Zeiger und Dateien gehen über den verschlüsselten WebRTC-Datenkanal. Medien nutzen WebRTC-Medienspuren. Die App hat kein Analyse-SDK, keinen Service Worker, keine Aufnahmefunktion und keine dauerhafte Sitzungsspeicherung. Passwortmanager, Browserhistorie, Geräteberechtigungen, externe Kommunikationswege, manuelle Downloads und Zwischenablage liegen außerhalb ihrer Kontrolle. Vertraue dem ausliefernden Host. Es gibt keine Fernshell, keinen Eingabeagenten, keinen unbeaufsichtigten Zugang und keine WebMCP-Schnittstelle.

## Entwicklung

```sh
npm ci --ignore-scripts
npm run build
npm run check
```

Quelltexte unter `src/`, Generator in `build.mjs`. Der Generator integriert die benötigten lizenzierten Ressourcen und erzeugt die Skript-Prüfsumme der Content Security Policy. Die Einzeldatei wird mitversioniert. Siehe [Prüfbericht](TESTS.md) und [Quellen und Lizenzen](QUELLEN.md).
