# Quellen und Lizenzen

Stand der Prüfung am 21. Dezember 2026. Die verlinkten Texte dienen der Einordnung. Die Anwendung lädt sie nicht.

## Technische Grenzen

- [W3C Screen Capture](https://www.w3.org/TR/screen-capture/) beschreibt die Wahl der Quelle über `getDisplayMedia`, die erforderliche Nutzeraktivierung und das Verbot einer dauerhaft gespeicherten Zustimmung zur Bildschirmfreigabe. Die Spezifikation ist ein Arbeitsentwurf. Welche Quellen der Browser anbietet, hängt von Plattform und Browser ab.
- [W3C Media Capture and Streams](https://www.w3.org/TR/mediacapture-streams/) behandelt Mikrofonberechtigungen, den Lebenszyklus einer Spur, Entzug, `ended` und `stop()`. Fernfenster beendet die Sitzung zusätzlich selbst, wenn eine Person stoppt.
- [W3C WebRTC](https://www.w3.org/TR/webrtc/) beschreibt Peer-Verbindungen, ICE, Datenkanäle, Transceiver, `replaceTrack` und den Relay-Modus. Übertragungswege hängen von Browser- und Netzwerkregeln ab. [IETF RFC 8445](https://www.rfc-editor.org/rfc/rfc8445.html) erläutert ICE, [RFC 8489](https://www.rfc-editor.org/rfc/rfc8489.html) STUN und [RFC 8656](https://www.rfc-editor.org/rfc/rfc8656.html) TURN.
- [IETF RFC 8827](https://www.rfc-editor.org/rfc/rfc8827.html) erläutert die WebRTC-Sicherheitsarchitektur und Zertifikat-Fingerabdrücke. Fernfensters verkürzte Anzeige ist ein eigener, manuell abzugleichender Wert. Sie entsteht aus den SHA-256-DTLS-Fingerabdrücken in Angebots- und Antwortreihenfolge. Der Abgleich über einen unabhängigen Kontaktweg und das Vertrauen in den ausliefernden Host bleiben entscheidend.
- Die Bildschirmaufnahme liefert Bilddaten. Eine Webseite erhält dadurch keine systemweiten Eingaberechte. [W3C UI Events](https://www.w3.org/TR/uievents/) unterscheidet vom Browser erzeugte und synthetische Ereignisse. [Chrome Captured Surface Control](https://developer.chrome.com/docs/web-platform/captured-surface-control) dokumentiert einen begrenzten Sonderfall für Scrollen und Zoomen in erfassten Tabs. Fernfenster verändert nur seine eigene Darstellung und die freigegebene Notiz.
- [Apache Guacamole](https://guacamole.apache.org/doc/gug/using-guacamole.html) ist ein eigenständiger Browserclient für bestehende Gateway-Zugänge. Fernfenster bietet optional einen getrennten Link. Weder Clientcode noch Gateway sind enthalten.
- [Apple Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/) dienten als Gestaltungsreferenz für Bedienziele, Fokus, Farbe und Erscheinungsbild. CollaborationDraw, EchoLab und Echo dienten als lokale Lesereferenzen.

## Bestandteile der Einzeldatei

| Bestandteil | Herkunft und Lizenz | Nutzung |
| --- | --- | --- |
| Manrope, Latin Variable 5.3.2 | [Fontsource](https://www.npmjs.com/package/@fontsource-variable/manrope/v/5.3.2), [Manrope](https://github.com/googlefonts/manrope), SIL OFL 1.1 | Eingebettete WOFF2-Schrift |
| Lucide Static 1.94.0 | [Lucide](https://lucide.dev/license), ISC und MIT-Hinweise für Feather | Eingebettete SVG-Symbole |
| QR Code Generator 2.0.4 | [Kazuhiko Arase](https://github.com/kazuhikoarase/qrcode-generator), MIT | QR direkt im Browser erzeugen |

Die vollständigen Hinweise und Lizenztexte stehen in der Einzeldatei unter „Anleitung“ → „Technik, Quellen und Lizenzen“. Der Build liest die Originaltexte von Fontsource und Lucide aus den festgelegten npm-Paketen sowie [QR-MIT.txt](vendor/QR-MIT.txt). QR Code ist eine eingetragene Marke von DENSO WAVE INCORPORATED. Beide großen Illustrationen und die fiktiven Testinhalte wurden für dieses Projekt erstellt. Für den eigenen Code ist keine öffentliche Nachnutzungslizenz erteilt.

## Betrieb und Prüfung

- [Node.js](https://nodejs.org/en/about/previous-releases) mit Standardmodulen für HTTP, HTTPS, Kryptografie, Prozesse und Tests. [Node-Lizenz](https://github.com/nodejs/node/blob/main/LICENSE). Das Repository enthält keine Node-Laufzeit.
- [coturn 4.19.2](https://github.com/coturn/coturn/releases/tag/4.19.2), [BSD-3-Clause](https://github.com/coturn/coturn/blob/4.19.2/LICENSE), nur optional für den lokalen Komfortstart und das Testlabor. Kein Bestandteil von Git oder der HTML-Ausgabe. Lokaler Quellbezug über das offizielle Tag-Archiv mit Prüfung gegen den SHA-256-Wert der [Homebrew-Formel](https://formulae.brew.sh/formula/coturn). Lokale Build-Abhängigkeiten sind [libevent](https://github.com/libevent/libevent/blob/master/LICENSE) und [OpenSSL 3](https://openssl-library.org/source/license/). Der Test erzeugt mit dem vorhandenen OpenSSL-Befehl ein kurzlebiges selbstsigniertes Zertifikat.
- [Playwright und Playwright Core 1.66.1](https://github.com/microsoft/playwright), Apache-2.0, mit separaten Testbrowsern [Chromium](https://chromium.googlesource.com/chromium/src/+/main/LICENSE) und [WebKit](https://webkit.org/licensing-webkit/). Die Browser werden nicht mitgeliefert.
- [axe-core 4.14.1](https://github.com/dequelabs/axe-core), MPL-2.0, für automatische Barrierefreiheitsprüfungen. [jsQR 1.4.0](https://github.com/cozmo/jsQR), Apache-2.0, und [pngjs 7.0.0](https://github.com/pngjs/pngjs), MIT, für den QR-Rückvergleich. Nur im Test.
- Paketversionen und Integritätswerte stehen in [package-lock.json](package-lock.json). Alle npm-Abhängigkeiten dienen der Erstellung oder Prüfung. Der Einladungsdienst selbst läuft mit Node-Standardmodulen.
