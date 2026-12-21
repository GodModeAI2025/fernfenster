# Abschlussprüfung am 21. Dezember 2026

**Ergebnis** – Der vollständige Lauf von `npm test` endete mit Status 0. Das [Protokoll](tests/abschluss.txt) enthält zwei bestandene Serverprüfungen und 20 bestätigte Schritte der Browserprüfung. Die getestete `index.html` hat den SHA-256-Wert `e05d50019c77deaf05e9881fa72c1061953d4548e038491a0c52f6ad58003720`.

## Umgebung und Methode

- macOS 27.3 auf Apple Silicon, Node.js 24.19.0, Playwright 1.66.1, Chromium Headless Shell 160.0.8195.19 und Playwright-WebKit 27.2. Zwei eigenständige Chromium-Profilverzeichnisse und ein separates WebKit-Profil. Die Profile wurden nach dem Lauf entfernt.
- HTTP auf Loopback, lokale TLS-Verbindung mit selbstsigniertem Kurzzeitzertifikat und direkter Dateiaufruf. Im Test wurde die Zertifikatsprüfung für das Laborzertifikat ausgesetzt. Die App selbst ändert keine TLS-Regeln.
- Echter WebRTC-Verbindungsaufbau, echte Medienübertragung und Datenkanäle. Der Test beobachtet die Peer-Verbindungen über eine Unterklasse der nativen Browserklasse. Lokales coturn 4.19.2 auf 127.0.0.1, TCP zum Relay, Richtlinie „Nur über TURN“, Relay-Kandidaten per `getStats()` verifiziert. Im Abschlusslauf wurden keine Browseroptionen zur Änderung der WebRTC-Adressschutzregeln gesetzt.
- Playwright ersetzt in den beiden Chromium-Profilen `getDisplayMedia` und `getUserMedia` durch eine bewegte Canvas-Quelle mit wechselnder Farbe, Laufschrift und Quadrat sowie einen synthetischen Web-Audio-Oszillator. Die Testquelle erzeugt 12 Bilder pro Sekunde. „Nicht erlaubt“, eine verzögerte Zustimmung und ein beendeter Track werden simuliert. WebKit empfängt die Quelle ohne solche Ersetzungen. Weder Desktop noch echte Mikrofone, Kamera oder persönliche Dateien wurden verwendet.
- Screenshots aus dem Lauf liegen lokal unter `.local/`. Das Sitzungsbild verdeckt den Prüfwert. Das Git-Protokoll enthält weder Sitzungsdaten noch Screenshots. Die Startseiten wurden visuell kontrolliert.

## Nachgewiesene Wirkungen

| Prüfung | Beobachtung |
| --- | --- |
| Rollen und Einladungen | Link, privater Einmalcode und QR-Rückvergleich, Anklopfen, Ablehnung, Sperre für einen dritten Browser, neuer Link im offenen Tab, Link beim frischen Laden und verbrauchter Code geprüft. Zeitablauf mit kontrollierter Serveruhr. |
| Manuelles Verfahren | Zwei direkt geöffnete Einzeldateien tauschen Angebot und Antwort ohne Signalisierungsserver aus. Ungültige Eingabe und Antwort einer fremden Sitzung wurden zurückgewiesen. Eigener lokaler TURN-Dienst für den Medienweg. |
| Abgleich | Beide Seiten sehen dieselben zwölf Zeichen. Annahme erst nach Bestätigung. Eine einseitige Zustimmung öffnet den Raum noch nicht. Abbruch beim Abgleich geprüft. |
| Chromium zu Chromium und Chromium zu WebKit | Textchat in beide Richtungen mit wörtlich angezeigtem Test-Markup. Auf der Empfängerseite ist keine eigene Schaltfläche zum Teilen. Wechselnde Bildpixel am Empfänger, Zeiger per Tastatur, sichtbare Linie auf beiden Leinwänden, Zoom, Vollbildzustand, Größenwechsel von 640 × 360 auf 540 × 420, relative Lage und gemeinsames Löschen geprüft. |
| Notiz in beiden Paaren | Vor Übergabe kein Entwurf auf der Gegenseite. Nach Übergabe schreibgeschützte Eigentümeransicht, Textänderung, Auswahl und Navigation in beide Richtungen. Widerruf leert die helfende Seite. Neue Übergabe und freiwillige Rückgabe geprüft. |
| Dateien in beiden Paaren | Erst Ablehnung, dann Annahme. Der Browser hat jeweils eine neu erzeugte Binärdatei mit 1.048.697 Byte heruntergeladen. Alle Bytes stimmten mit der jeweiligen Quelle überein. |
| Sprache und Abbruch in Chromium | Sprachwunsch abgelehnt, Mikrofonverweigerung auf jeder Seite, Freigabe mit beidseitigen synthetischen Tonspuren. Simulierter Bildschirmstopp bei aktiver Sprach- und Notizfreigabe, verspätete Quelle nach Abbruch, erneute Freigabe, simulierter Mikrofonentzug und Neuladen geprüft. Tracks beendet, Peer-Verbindung geschlossen, Arbeitsfelder und Downloadlink geleert. |
| Bedienung | Browserdiagnose ohne Medienaufruf im instrumentierten Profil, Schließen per Escape, Hell/Dunkel und Breiten 320, 375, 430 und 768 CSS-Pixel in beiden Engines, Livebild bei mobiler Breite. axe-core fand auf Chromium-Startseite und im geöffneten Raum bei der geprüften Auswahl von WCAG-Regeln keine Verstöße. |
| HTTP und lokaler Betrieb | Fremde Origin, ungültige Daten, Übergröße, wiederholte Einlieferung, Zugriff ohne Rollenschlüssel, Cache-Verbot und Anfragelimit geprüft. HTTPS-Sitzung lokal, konfigurierten Gateway-Link nur ausgelesen. Separater Direktstart von `node lokal.mjs`, HTTP-Antwort mit aktiver lokaler Vermittlung und kontrolliertes Beenden mit Status 0 bestätigt. |
| Paketstand | `npm audit` meldete zum Prüfzeitpunkt keine bekannten Schwachstellen. Dies ersetzt keine Sicherheitsprüfung der Anwendung. |

## Auffälligkeiten und Grenzen

Die hier zunächst verwendete Chromium-161-Headless-Shell lieferte auf diesem Mac keine fortlaufenden Animationsbilder. Der Test lief mit dem bereits vorhandenen Chromium 160. Direkte Verbindungen ohne TURN kamen zwischen den isolierten Testprofilen bei geschützten lokalen Netzadressen nicht zuverlässig zustande. Ein früher Diagnoselauf mit abweichender mDNS-Einstellung in Chromium half, dies einzugrenzen. Der nachfolgende vollständige Lauf verwendet den lokalen TURN-Dienst und die regulären WebRTC-Einstellungen. Der Komfortstart ist für diesen Fall eingerichtet.

Behoben und nachgeprüft wurden unter anderem die Linkübernahme in einem bereits geöffneten Tab, der zugängliche Name der Zoomsteuerung sowie das Verwerfen einer teilweise freigegebenen Sprachverbindung. Der Test behandelt auch eine leere Zwischenseite beim Öffnen einer Einladung separat.

Die Prüfung belegt keine Verbindung zwischen physischen Geräten oder getrennten Netzen, keine echte Betriebssystemauswahl im Bildschirmdialog, keine physische Mikrofonqualität und keine Abnahme auf iOS, Android oder Safari. Die verwendete WebKit-Engine lief als Empfänger. Eine produktive TLS-Kette, ein externer STUN/TURN-Dienst und echte Gateway-Anmeldungen wurden nicht geprüft. Keine Veröffentlichung und kein Zugriff auf fremde Rechner.

## Wiederholen

Auf diesem eingerichteten Mac genügt im Projektordner `npm test`. Für einen neuen Checkout

```sh
npm ci --ignore-scripts
npx playwright install chromium webkit
TURN_TEST=/absoluter/pfad/zu/turnserver npm test
```

Der lokale Teststarter erwartet einen kompatiblen coturn-Build, getestet mit 4.19.2. Auf diesem Gerät wird der Build in `.local/coturn-4.19.2/bin/turnserver` automatisch erkannt. Das offizielle coturn-Archiv wurde gegen SHA-256 `2c80e4dffd0eb410951ba469f5cf8bd9b4a0658afc72d816f5c519c0c988d75c` geprüft. Es wurde ausschließlich im Projekt unter `.local/` mit OpenSSL 3 und libevent übersetzt. Für das Testzertifikat ist der Befehl `openssl` notwendig. Mit `CHROMIUM_PATH` lässt sich eine vorhandene Chromium-Shell wählen. Ohne coturn versucht die Suite direkte Verbindungen und überspringt den separaten Komfortstart. Ein solcher Lauf hat andere Netzwerkbedingungen.
