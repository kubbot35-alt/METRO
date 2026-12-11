# Polityka Bezpieczeństwa (Security Policy)

Oficjalna polityka bezpieczeństwa projektu **WTP Warszawa Simulator v2.0** (`kubbot35-alt/METRO`).

---

## Wspierane wersje (Supported Versions)

Poniższa tabela określa, które wersje projektu otrzymują obecnie poprawki bezpieczeństwa:

| Wersja (Version) | Status |
| :--- | :--- |
| **2.0.x** (Metro Warszawskie – aktualna wersja produkcyjna na GitHub Pages) | ✅ Wspierana (Supported) |
| **1.x.x** | ❌ Niewspierana (Unsupported) |

---

## Zgłaszanie podatności (Reporting a Vulnerability)

**Prosimy nie zgłaszać luk bezpieczeństwa poprzez publiczne GitHub Issues.**

Jeśli wykryjesz potencjalną podatność bezpieczeństwa w projekcie, zgłoś ją w sposób poufny jedną z poniższych metod:

1. **GitHub Private Vulnerability Reporting (zalecane):**
   Przejdź do zakładki **Security → Advisories → Report a vulnerability** w repozytorium `kubbot35-alt/METRO` i opisz dokładnie wykryty problem oraz kroki pozwalające na jego odtworzenie.
2. **Kontakt bezpośredni:**
   Skontaktuj się bezpośrednio z właścicielem repozytorium (`@kubbot35-alt`).

### Czas reakcji i przebieg obsługi zgłoszenia (Response Timeline)

- **Potwierdzenie odbioru:** w ciągu **48–72 godzin** od otrzymania zgłoszenia.
- **Weryfikacja i dalsze kroki:** po analizie zgłoszenia przekażemy informację o jego statusie, ocenie wpływu oraz planowanym terminie publikacji poprawki.
- Prosimy o powstrzymanie się od publicznego ujawniania szczegółów podatności do momentu wydania poprawki.

---

## Zakres projektu i architektura bezpieczeństwa (Scope & Architecture)

- **Charakter aplikacji:** **WTP Warszawa Simulator v2.0** jest aplikacją przeglądarkową typu **client-side** napisaną w TypeScript (Three.js, Web Audio API) i hostowaną statycznie na **GitHub Pages**.
- **Prywatność i dane użytkownika:** Postęp kariery, statystyki oraz ustawienia są zapisywane wyłącznie lokalnie w przeglądarce gracza (`localStorage`), bez przesyłania wrażliwych danych osobowych na zewnętrzne serwery.
- **Poza zakresem zgłoszeń bezpieczeństwa:** Zwykłe błędy w rozgrywce, problemy z fizyką jazdy, grafiką 3D, dźwiękiem lub interfejsem użytkownika nie są podatnościami bezpieczeństwa — prosimy zgłaszać je w standardowej zakładce **Issues**.
