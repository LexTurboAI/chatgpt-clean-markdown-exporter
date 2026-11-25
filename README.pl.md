# ChatGPT Clean Markdown Exporter

Lekki userscript do Tampermonkey/Violentmonkey, który eksportuje pojedynczą rozmowę ChatGPT do czystego, tekstowego Markdowna.

## Wersje

| Wersja | Plik | Instalacja | Domyślny wynik |
|---|---|---|---|
| **2.0.0 — Clean Export Edition** (zalecana) | `ChatGPT-Clean-Markdown-Exporter-v2.0.user.js` | [Zainstaluj 2.0](https://github.com/LexTurboAI/chatgpt-clean-markdown-exporter/raw/main/ChatGPT-Clean-Markdown-Exporter-v2.0.user.js) | wyłącznie treść rozmowy, bez znaczników po obrazach |
| 0.1.0 (oryginał) | `ChatGPT-Clean-Markdown-Exporter.user.js` | [Zainstaluj 0.1.0](https://github.com/LexTurboAI/chatgpt-clean-markdown-exporter/raw/main/ChatGPT-Clean-Markdown-Exporter.user.js) | tekst + placeholdery `[IMAGE REMOVED: ...]` |

Obie wersje są niezależnymi skryptami: można je mieć zainstalowane jednocześnie,
a aktualizacja jednej nigdy nie nadpisze drugiej. Wszystkie wydania: [GitHub Releases](https://github.com/LexTurboAI/chatgpt-clean-markdown-exporter/releases).

### Co nowego w 2.0

- **Tryb CLEAN (domyślny, przycisk `MD2`):** brak `[IMAGE REMOVED: ...]`,
  `[MEDIA REMOVED: ...]`, `[Unsupported content: ...]`, `[audio]`, brak Base64,
  brak linków do obrazów `sandbox:`, brak pustych bloków po usuniętych obrazach.
  Wiadomość zawierająca wyłącznie obraz znika w całości.
- **Tryb ARCHIVE (tylko z menu userscriptu):** dotychczasowy styl z placeholderami obrazów.
- Tokeny cytowań z wyszukiwania stają się linkami źródłowymi Markdown zamiast „krzaków”.
- Dokumenty Canvas są eksportowane (0.1.0 je gubiła).
- Tekst wpisany ręcznie nigdy nie jest usuwany, nawet jeśli wygląda jak znacznik
  (np. gdy rozmawiasz o `[IMAGE REMOVED: user-upload]`). Bloki kodu nie są modyfikowane.

Szczegóły: [CHANGELOG.md](CHANGELOG.md), raport z testów: [docs/TEST_REPORT.pl.md](docs/TEST_REPORT.pl.md).

Narzędzie powstało dla pracy mobilnej i terenowej: kiedy eksport rozmowy puchnie przez obrazy Base64, telefon dostaje zadyszki, edytory Markdown się dławią, a cały workflow zaczyna przypominać walkę z hydrą.

## Po co to istnieje

Niektóre eksportery ChatGPT zachowują obrazy przez osadzanie ich bezpośrednio w Markdownie jako `data:image` / Base64. To bywa dobre dla archiwum, ale jest fatalne, gdy potrzebujesz małego pliku tekstowego do NotebookLM, Obsidiana, Claude, Gemini albo dalszej analizy przez modele językowe.

Ten skrypt robi odwrotnie:

- zostawia tekst rozmowy;
- zostawia prostą strukturę wypowiedzi;
- nie pobiera obrazów;
- nie osadza Base64;
- zamienia obrazy i nieobsługiwane media na czytelne placeholdery.

## Funkcje

Poniższa lista opisuje 0.1.0. Wersja 2.0 zachowuje wszystko, ale domyślnie
nie wstawia placeholderów obrazów (zob. „Co nowego w 2.0”).

- Eksport aktualnej rozmowy ChatGPT do pliku `.md`.
- Pływający przycisk `MD` w interfejsie ChatGPT.
- Komenda w menu Tampermonkey: `Export Clean Markdown`.
- Proste nagłówki: `#### You:` i `#### ChatGPT:`.
- Obrazy użytkownika są zastępowane przez `[IMAGE REMOVED: user-upload]`.
- Obrazy wygenerowane są zastępowane przez `[IMAGE REMOVED: generated-image]`.
- Zwykły tekst i zwykłe linki zostają.
- Bez `data:image`.
- Bez Base64.
- Bez pobierania `sediment://`.
- Bez JSZip.
- Bez html2canvas.
- Bez zewnętrznych `@require`.

## Instalacja

Instrukcja krok po kroku: [docs/INSTALLATION.pl.md](docs/INSTALLATION.pl.md).

1. Zainstaluj Tampermonkey albo Violentmonkey w przeglądarce.
2. Kliknij [Zainstaluj 2.0](https://github.com/LexTurboAI/chatgpt-clean-markdown-exporter/raw/main/ChatGPT-Clean-Markdown-Exporter-v2.0.user.js)
   (albo [Zainstaluj 0.1.0](https://github.com/LexTurboAI/chatgpt-clean-markdown-exporter/raw/main/ChatGPT-Clean-Markdown-Exporter.user.js)) i potwierdź instalację.
3. Otwórz konkretną rozmowę ChatGPT.
4. Wersja 2.0: kliknij zielony przycisk `MD2` (eksport CLEAN) albo użyj menu
   userscriptu: `Export Clean Markdown (2.0)` / `Export Archive Markdown with image markers (2.0)`.
   Wersja 0.1.0: niebieski przycisk `MD`.

## Uwagi przeglądarkowe

Skrypt jest projektowany pod:

- desktopowe przeglądarki z Tampermonkey/Violentmonkey;
- Firefox na Androidzie z Tampermonkey, gdzie małe eksporty są szczególnie przydatne.

ChatGPT jest szybko zmieniającą się aplikacją webową. Jeżeli OpenAI zmieni wewnętrzne API albo obsługę sesji, skrypt może wymagać aktualizacji.

## Model bezpieczeństwa

Skrypt:

- działa tylko na `chatgpt.com` i `chat.openai.com`;
- nie ma zewnętrznych zależności;
- nie wysyła rozmów na zewnętrzne serwery;
- korzysta z aktualnej zalogowanej sesji ChatGPT, żeby pobrać bieżącą rozmowę z ChatGPT;
- tworzy lokalny plik Markdown przez mechanizm pobierania w przeglądarce.

## Filozofia outputu

To nie jest eksporter archiwalny pełnej wierności. To jest lekki eksporter terenowy: tekst przede wszystkim, blobom wstęp wzbroniony.

Do plików, które już spuchły od Base64, użyj osobnego oczyszczacza, np. Blob Exorcist.

## Motto

> Ex chao Markdownico ordinem feci.  
> Facilius. Simplicius. Melius.

## Licencja

MIT License. Zobacz `LICENSE`.
