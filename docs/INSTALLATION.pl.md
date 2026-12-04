# Instalacja w Tampermonkey

## Wersja 2.0 (zalecana)

1. Zainstaluj Tampermonkey albo Violentmonkey (Chrome, Edge, Brave, Opera,
   Firefox na komputerze lub Firefox na Androidzie).
2. Otwórz adres:
   `https://github.com/LexTurboAI/chatgpt-clean-markdown-exporter/raw/main/ChatGPT-Clean-Markdown-Exporter-v2.0.user.js`
3. Menedżer userscriptów pokaże ekran instalacji skryptu
   **ChatGPT Clean Markdown Exporter 2.0** w wersji **2.0.0** — potwierdź.
4. Wejdź w konkretną rozmowę ChatGPT (adres zawiera `/c/`).
5. Kliknij zielony przycisk `MD2` — pobierze się plik `ChatGPT-CLEAN-<tytuł>-<data>.md`.

Tryb ARCHIVE (ze znacznikami miejsc po obrazach) jest dostępny wyłącznie
z menu menedżera userscriptów: `Export Archive Markdown with image markers (2.0)`.
Na Androidzie menu otwiera się z ikony Tampermonkey w menu Firefoksa
(Rozszerzenia → Tampermonkey).

## Wersja 0.1.0 (oryginalna)

Adres: `https://github.com/LexTurboAI/chatgpt-clean-markdown-exporter/raw/main/ChatGPT-Clean-Markdown-Exporter.user.js`
(identyczny plik jest w wydaniu `v0.1.0`). Przycisk: niebieski `MD`.

## Obie wersje jednocześnie

Wersje 0.1.0 i 2.0 mają różne `@name` i `@namespace`, więc menedżer traktuje
je jako dwa różne skrypty: instalacja 2.0 nie zastępuje 0.1.0, a aktualizacje
2.0 pobierane są wyłącznie z pliku 2.0. Gdy obie są włączone, widać dwa
przyciski (`MD2` nad `MD`) i każdy pobiera własny plik.

Aby zostawić tylko 2.0: w panelu Tampermonkey wyłącz lub usuń skrypt
„ChatGPT Clean Markdown Exporter” (bez „2.0”).

## Jeżeli przycisk się nie pojawia

- odśwież rozmowę;
- sprawdź, czy Tampermonkey jest aktywny na `chatgpt.com`;
- sprawdź, czy jesteś zalogowany do ChatGPT;
- otwórz konkretny czat z adresem zawierającym `/c/`;
- w Chrome/Edge z Manifest V3: włącz „Zezwalaj na skrypty użytkownika”
  (lub tryb dewelopera) w ustawieniach rozszerzenia Tampermonkey.
