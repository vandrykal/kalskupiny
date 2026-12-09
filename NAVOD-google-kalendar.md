# Plánovač akcí + soukromý Google Kalendář

Stránka `planovani.html` umí ukládat akce do **soukromého Google Kalendáře**. Kdo má kalendář sdílený nebo odebíraný, uvidí změny termínů a názvů automaticky.

```
planovani.html (GitHub Pages, bez dat)
      │  adresa /exec + tajný klíč (uložené jen v prohlížeči editora)
      ▼
Google Apps Script (apps-script/Code.gs, běží pod vaším účtem)
      ▼
Soukromý Google Kalendář „Akce skupiny“
      ├─ sdílení s konkrétními lidmi (Google účty)  → změny téměř okamžitě
      └─ tajná adresa iCal (iPhone, Outlook…)       → změny podle intervalu obnovy aplikace
```

Na GitHubu není žádný termín ani klíč. Stránka bez klíče je prázdná aplikace.

---

## A. Kalendář (5 min)

1. Na <https://calendar.google.com> vlevo u **Další kalendáře** klepněte na **＋ → Vytvořit nový kalendář**. Zadejte název např. „Akce skupiny“ a časové pásmo Praha.
2. Otevřete **Nastavení** nového kalendáře:
   - V části **Přístupová oprávnění k událostem** nechte volbu **Zpřístupnit veřejnosti** VYPNUTOU.
   - V části **Sdílet s konkrétními lidmi** přidejte členy skupiny. Většina dostane oprávnění *Zobrazit všechny podrobnosti události*, spoluorganizátoři *Provádět změny v událostech*.
   - V části **Integrovat kalendář** zkopírujte **ID kalendáře** (`…@group.calendar.google.com`).

## B. Apps Script (10 min)

1. Na <https://script.google.com> zvolte **Nový projekt** a pojmenujte ho např. „Plánovač akcí API“.
2. V **Nastavení projektu** (ozubené kolo) zapněte *Zobrazovat soubor manifestu „appsscript.json“ v editoru*. Pak do `appsscript.json` vložte obsah souboru `apps-script/appsscript.json`.
3. Do `Code.gs` vložte obsah `apps-script/Code.gs`. Do konstanty `CALENDAR_ID` vložte ID z kroku A2 a uložte.
4. Nahoře vyberte funkci **`nastavit`** a dejte **Spustit**. Google požádá o oprávnění ke kalendáři.
   - Pokud se zobrazí „Aplikace není ověřena“, zvolte **Rozšířené → Přejít na … (nebezpečné)**. Jde o váš vlastní skript.
   - V **Protokolu provádění** se objeví **KLÍČ PRO APLIKACI**. Zkopírujte ho.
5. Zvolte **Nasadit → Nové nasazení**, typ **Webová aplikace** a nastavte:
   - *Spustit jako:* **Já**
   - *Kdo má přístup:* **Kdokoli**
   
   Po **Nasadit** zkopírujte adresu končící `/exec`.

> „Kdokoli“ znamená jen to, že stránka smí skript zavolat. Bez platného klíče skript nevrátí žádná data.
>
> Po každé úpravě kódu: **Nasadit → Spravovat nasazení → ✏️ → Verze: Nová verze**. Adresa `/exec` zůstane stejná.

## C. Připojení stránky (1 min na každé zařízení editora)

1. Otevřete `planovani.html` a v horní liště klepněte na **💾 Jen v prohlížeči**.
2. Vložte adresu `/exec` a klíč.
3. Pokud v prohlížeči už máte akce, zaškrtněte **Nahrát do kalendáře i … akcí**.
4. Klepněte na **Ověřit a připojit**. Štítek se změní na **☁️ Google Kalendář**.

Každá změna se odešle zhruba do 1 s. Stav ukládání je vidět vedle štítku. Při chybě klepnutím na „zkusit znovu“ odešlete neuložené akce.

Klíč posílejte jen editorům a soukromě. Členové, kteří akce jen čtou, klíč nepotřebují.

## D. Jak to uvidí ostatní

- **S Google účtem:** stačí sdílení z kroku A2. Změny se objeví téměř hned a fungují i v telefonu (Google Kalendář, iPhone s přidaným Google účtem).
- **iPhone s Google účtem (doporučeno):** *Nastavení → Kalendář → Účty → Přidat účet → Google*. Pak na <https://calendar.google.com/calendar/syncselect> zaškrtněte sdílený kalendář „Akce skupiny“. Bez tohoto kroku iPhone sdílené kalendáře nezobrazí.
- **Bez Google účtu (odběr):** v Nastavení kalendáře → **Integrovat kalendář** zkopírujte **Tajnou adresu ve formátu iCal** (obsahuje `/private-…/basic.ics`) a pošlete ji soukromě.
  - iPhone: *Nastavení → Kalendář → Účty → Přidat účet → Jiný → Přidat odebíraný kalendář*.
  - Outlook: *Přidat kalendář → Odebírat z webu*.
  - Aktualizace přichází podle intervalu obnovy dané aplikace.
  - **Chyba „Nelze se připojit pomocí SSL“ / „Nelze ověřit informace o účtu“:** iPhone takto hlásí i to, že adresa nevrací kalendář.
    - Nejčastěji jde o **veřejnou** adresu (`…/public/basic.ics`), která u neveřejného kalendáře nefunguje. Použijte **tajnou** adresu.
    - Kontrola: vložte adresu do Safari. Musí nabídnout soubor kalendáře, ne chybovou stránku.
    - Adresu vkládejte celou, bez mezer a zalomení. Nabídku „pokračovat bez SSL“ nepoužívejte.
- Když tajná adresa unikne, dejte u ní **Resetovat**. Stará přestane fungovat.

## E. Bezpečnost a údržba

| Situace | Co udělat |
|---|---|
| Klíč se dostal k nepovolaným | V editoru skriptu spusťte `zmenitKlic`. Nový klíč z protokolu znovu zadejte u editorů. |
| Unikla tajná adresa iCal | Kalendář → Integrovat kalendář → Resetovat. |
| Chci zpět jen ukládání v prohlížeči | Štítek ☁️ → **Odpojit**. Akce v kalendáři zůstanou. |
| Aktualizace skriptu (nová verze `Code.gs`) | Vložte nový kód a dejte **Nasadit → Spravovat nasazení → ✏️ → Nová verze**. Adresa `/exec` i klíč zůstanou. |
| Záloha | Menu **Data → Záloha (JSON)**, nebo export v Google Kalendáři. |

**Dovolená:** odškrtnuté dny dovolené se ukládají do události jako skrytý štítek `bezDovolene`. Vyžaduje verzi `Code.gs` z 9. 12. 2026 nebo novější.

**Omezení:** Opakované akce a akce s časem vytvořené přímo v Google Kalendáři se ve stránce zobrazí, ale jen pro čtení. Upravují se v Google Kalendáři. Ve stránce se pracuje vždy s jedním vybraným rokem.
