# Raport z testów — v2.0.0 Clean Export Edition

Data: 2026-11-25. Środowisko: Linux, Node 22, Playwright + Chromium (headless).

## 1. Testy wykonane automatycznie

Uruchomienie:

```bash
node tests/run-tests.js
```

```bash
node tests/browser-test.js
```

(drugi wymaga pakietu `playwright` i przeglądarki Chromium).

Dane testowe (`tests/fixtures.js`) to **syntetyczne rozmowy** zbudowane według
struktury JSON zwracanej przez `/backend-api/conversation/<id>`
(`mapping`, `parent`, `current_node`). Nie użyto prawdziwych rozmów.

### `tests/run-tests.js` — 16/16 PASS

| # | Przypadek | Wynik |
|---|---|---|
| 1 | Rozmowa bez obrazów: nagłówki, lista, tabela, wzory `$…$`/`$$…$$`, blok kodu, cytat, link — wynik CLEAN identyczny bajt w bajt z 0.1.0 | PASS |
| 2 | Obrazy przesłane przez użytkownika: brak znaczników, tekst zachowany, wiadomość z samym obrazem znika, kolejność zachowana | PASS |
| 3 | To samo w trybie ARCHIVE — identyczne z 0.1.0 | PASS |
| 4 | Obrazy generowane (DALL·E / narzędzie obrazów, wykres z Pythona): brak bloków `Tool output`, brak tekstu systemowego narzędzia, brak `![](sandbox:…png)`, link `[CSV](sandbox:…)` zachowany | PASS |
| 5 | To samo w ARCHIVE — zgodne z 0.1.0 poza poprawioną etykietą obrazu DALL·E (`generated-image` zamiast `user-upload`) | PASS |
| 6 | Puste bloki: obraz w osobnej linii między akapitami nie zostawia podwójnych pustych linii; Base64 (Markdown i `<img>`) usunięte | PASS |
| 7 | ARCHIVE: Base64 zastąpione `[IMAGE REMOVED: embedded-base64]`, nigdy nie trafia do pliku | PASS |
| 8 | Użytkownik omawia znaczniki `[IMAGE REMOVED: …]` i `[MEDIA REMOVED: …]` w treści + Base64 w bloku kodu — wszystko zachowane dosłownie | PASS |
| 9 | Cytowania z wyszukiwania: tokeny → linki Markdown, grupy obrazów usunięte, encje zachowują nazwę, zwykłe słowa nigdy nie są podmieniane | PASS |
| 10 | Canvas: dokument tekstowy, dokument kodu i pełne przepisanie są eksportowane (0.1.0 je gubiła) | PASS |
| 11 | Nieobsługiwane typy (`user_editable_context`, `model_editable_context`, transkrypcja audio, nieznana część) — brak znaczników w CLEAN, tekst transkrypcji zachowany | PASS |
| 12 | Bardzo długa rozmowa: 20 000 wiadomości (≈1,15 MB Markdown) — komplet, kolejność, czas ≈ 75 ms (0.1.0: ≈ 19 ms) | PASS |
| 13 | Gałęzie rozmowy: eksportowana jest tylko aktualna ścieżka `current_node` | PASS |
| 14 | Metadane: inne `@name` i `@namespace` niż 0.1.0, wersja `2.0.0`, `@updateURL` wskazuje tylko plik 2.0, 0.1.0 nie ma URL aktualizacji | PASS |
| 15 | Kontrola statyczna 2.0 (odpowiednik `static_check.ps1`): brak `@require`, `html2canvas`, `JSZip`, literału `data:image/`, `readAsDataURL`, `sediment://`, `eval(`, `innerHTML` | PASS |
| 16 | Plik 0.1.0 jest bajtowo identyczny z tagiem `v0.1.0` | PASS |

### `tests/browser-test.js` — PASS (Chromium desktop i emulacja Pixel 7)

Obie wersje wstrzyknięte jednocześnie do strony `https://chatgpt.com/c/test-id`
z podstawionymi odpowiedziami API (sesja + rozmowa) i prostą atrapą
`GM_registerMenuCommand`. Sprawdzono:

- oba przyciski istnieją jednocześnie i nie nachodzą na siebie; przetrwały przebudowę DOM strony;
- menu zawiera 3 niezależne komendy (1 z 0.1.0, 2 z 2.0);
- `MD2` pobiera `ChatGPT-CLEAN-….md` identyczny z wynikiem w Node;
- `MD` (0.1.0) dalej działa po staremu (placeholdery);
- komenda ARCHIVE 2.0 pobiera `ChatGPT-ARCHIVE-….md` identyczny z wynikiem w Node;
- zapytanie do API przekazuje token sesji.

## 2. Wymaga ręcznej weryfikacji w przeglądarce

Tych punktów **nie dało się wykonać** w środowisku testowym:

- [ ] Instalacja przez prawdziwy Tampermonkey (Chrome/Edge/Brave) i Violentmonkey
      z adresu `raw/main/…-v2.0.user.js` — ekran instalacji, nazwa, wersja.
- [ ] Firefox (desktop) + Tampermonkey — eksport z prawdziwej rozmowy.
- [ ] Firefox na Androidzie + Tampermonkey — widoczność `MD2`, komendy z menu, zapis pliku.
- [ ] Instalacja 2.0 obok zainstalowanej 0.1.0 w prawdziwym menedżerze:
      dwa wpisy na liście skryptów, ręczne „Sprawdź aktualizacje” nie zmienia 0.1.0.
- [ ] Prawdziwa rozmowa z: przesłanym zdjęciem, obrazem wygenerowanym, wyszukiwaniem
      internetowym (cytowania), Canvas — porównanie z widokiem w ChatGPT.
- [ ] Bardzo długa prawdziwa rozmowa (setki/tysiące wiadomości) — czas pobrania API.

Uwaga: `@updateURL` wskazuje gałąź `main`. Dopóki zmiany nie zostaną scalone
do `main`, link instalacyjny 2.0 zwróci 404 — do testów przed scaleniem użyj
pliku z gałęzi roboczej.

## 3. Wykryte ograniczenia

- Format JSON ChatGPT jest nieudokumentowany i zmienny. Obsługa cytowań
  (`content_references`, znaki U+E200–U+E2FF) i Canvas (`canmore.*`) opiera się
  na formacie znanym w momencie wydania; przy zmianie formatu skrypt degraduje
  się łagodnie (zostaje tekst, znikają tylko tokeny techniczne).
- Częściowe edycje Canvas (aktualizacje wzorcem) nie są eksportowane — nie da się
  ich odtworzyć bez wcześniejszej wersji dokumentu. Eksportowane są dokumenty
  utworzone i pełne przepisania.
- Stare znaczniki cytowań `【12†source】` zostają, jeśli ChatGPT nie podaje dla nich linku.
- Usuwanie obrazów Base64 z tekstu działa poza blokami kodu i dla ładunku ≥ 64
  znaków; Base64 łamane na wiele linii nie jest wykrywane.
- Wynik działań narzędzi (np. wyjście Pythona) jest pomijany — tak jak w 0.1.0.
- Konwersja jest ok. 4× wolniejsza niż w 0.1.0 (75 ms vs 19 ms dla 20 000 wiadomości) —
  w praktyce pomijalne wobec czasu pobrania rozmowy z API.
