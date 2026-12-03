# Weather v1

Widget-only implementation. The shell, Items, local-player, and P2P are untouched.

## Build

From the starter folder: `npm run typecheck -- weather`, `npm run test -- weather`, and `npm run build -- weather`. Output: `dist/runtime-widgets/weather/index.js`, installed in GEM Shell's `UserInterface/public/runtime-widgets/weather/` (where GEM Shell is: the starter's README; `--no-install` builds only). The module uses the shell's `/runtime/vue.js` and injected `widgetSdk`; Vue is not bundled.

For the isolated sample-data preview: `npm run preview -- weather`, then open the address it prints (`/widgets/weather/preview/`). Append `?setup` to exercise location selection. Preview code is not included in the production entry.

## Configuration

The shell owns configuration persistence. Location selection emits the existing `event` / `update:config` contract with the merged config. This is handled by the shell's GridLayout and Sidebar. Preferences are consumed reactively from `config.view`; this widget does not create a second settings screen.

```json
{
  "data": {
    "location": { "name": "Montréal", "region": "Québec", "country": "Canada", "latitude": 45.5, "longitude": -73.6 }
  },
  "view": {
    "units": "C",
    "coloredIcons": true,
    "atmosphere": true,
    "forecastDays": 3,
    "refreshInterval": 900000
  }
}
```

Units accept C/F; forecastDays accepts 3/7. Refresh is clamped to at least five minutes. Wind is currently displayed in km/h independently of temperature units. Legacy NWS grid strings prompt for a new location. No location is silently inferred or sent from device geolocation.

The grid comes first, with the responsive layout in the sidebar. Since v1.3 the toolbar is declared too (see "The strip (v1.3)").

## Data and service choice

Open-Meteo adapter: https://open-meteo.com/en/docs and https://open-meteo.com/en/docs/geocoding-api . The normalized model stores Celsius, km/h, nullable readings, date-only forecast days, and the location time zone. Current conditions are provider model data, not a claim of direct station observation. Additional providers can implement WeatherProvider.

The free hosted Open-Meteo endpoint is for non-commercial use. Public/commercial distribution requires a service/licensing decision; no secret API key is embedded. Review https://open-meteo.com/en/pricing before release. Attribution is a linked info icon beside the view switch; its host tooltip names Open-Meteo, the licence, rounding/unit conversion, and the update time. The link opens the source/licence page through the shell action API.

## Compact views (v1.1)

As of v1.2, the widget automatically stacks Current above Forecast when its allocated height is sufficient (about 300px at the default text size, a little more in narrow placements). Shorter placements retain the view switch. Shrinking restores the user's selected compact view and forecast range. Details remain in tooltips in either layout. No new Shell API is required; see [API-GAPS.md](./API-GAPS.md) for the actual outstanding host requests.

Both layouts distribute spare vertical space between their upper and lower sections. In compact mode the controls stay at the top while Current or Forecast rests at the bottom. In stacked mode Current stays at the top and Forecast rests at the bottom.

Current is the initial view; Forecast contains the three/seven-day card flip. Day details use the shell's globally registered `v-gex-tooltip` directive on focus/hover. The current temperature also shows forecast details and refreshes when clicked. No detail panel or footer occupies the widget.

The narrow forecast layout begins at its original breakpoint and presents one day at a time with the shell's horizontal `useScrollHints` composable. Chevrons page by one card, and an unavailable direction is represented by a straight edge bar. Native scrollbars remain hidden, while trackpad and mouse-wheel input can move the same horizontal strip.

Current has an intermediate layout. It keeps the city and region plus the standard left-aligned Current/Forecast pair while Forecast is already using its narrow card presentation. At 240px, the city block is removed, its full location moves into the temperature tooltip, and the view pair becomes one centered flipping button. If the forecast range wraps below that button, the button remains centered on its own row.

First use offers city entry and indicates that automatic detection is unavailable. No geolocation/Wi-Fi service exists in the inspected public widget SDK; implementing it in the widget via browser geolocation or IP lookup would cross the agreed API boundary. A consent-aware device-location API is a future Shell task. No automatic location request occurs.

## The strip (v1.3)

One grid row high (the grid's `minSize` is now 2 × 1), or in the toolbar, the widget is a single line:

- **Icon and temperature:** the current condition; the tooltip gives the details. A click flips the strip (the same flip as the other layouts) to the **3-day forecast**: today and the next two days, icon, high and low, sharing the width. A click there flips back (1.3.1).
- **Condition, then the city with today's high / low:** a click opens the location picker in a popover (`ui.openPopover`), since the strip has no room for the search. The picker is `WeatherSetup.vue`, the same component the full widget shows inline.
- **The next three days:** when the strip is wider than about 470 px.
- **A small "!"** when the last refresh failed or the forecast is out of date (its tooltip says which); a click refreshes. Otherwise the widget refreshes on its own schedule.

Sizes follow the strip's height (container queries): the icon and temperature grow up to a grid row, and under about 44 px (the toolbar at its lowest) the city line and day names drop. As it narrows, the days go first, then the text, leaving the icon and temperature. The strip takes over below about 130 px of height (with a little hysteresis), and always in the toolbar, which starts the widget at a fixed 300 px (`contexts.toolbar.width`).

## The moon phase contribution (v1.6)

Weather provides `gem.clock.contribution` with the id `moon` (entry.ts `provides`, `MoonPart.vue`): GEM Clock shows it
beside its dial at size L. GEM Shell draws it over the clock's box from Weather's own code, running as Weather. It needs
nothing: no network, no location, no settings. `moon.ts` computes the phase from the date (the mean synodic month from
the new moon of 2000-01-06 18:14 UTC: within about half a day of the real one), names it (eight phases) and draws the
lit part as an SVG path, northern view; tests in `tests/moon.test.ts`. It redraws every hour. Its colours are the
consumer's `--part-*` values once GEM Shell sets them (`--part-fg`, `--part-muted`), the page's text colour until then.

## The temperature now contribution (v1.7)

Weather provides a second `gem.clock.contribution`, id `now` (`NowPart.vue`): the current temperature, its icon and
the place. It runs as Weather: the forecast comes through Weather's own Network grant (the consent, if asked, names
Weather), "Detect my location" through its Geolocation, the units and how often it refreshes from Weather's settings.

- **Its own location**, kept in its own data (`sdk.instanceData().live('location')`: the part's owner, the same after
  a restart; not a placed Weather's, which lives in that copy's layout entry). The first time the tile says "Choose a
  location"; a click opens `WeatherSetup` in a popover below it (as the strip's picker), later to change it.
- The last report is a cache (`lifecycle.persistRef`): shown at once when the tile comes back, fetched again when older
  than "Refresh every"; a failed fetch shows "!" (the reason in its tooltip) and is tried again a minute later.
- In a preview (no network): a sample (21° and sunny in Montréal).

## Skins and the living sky (v2.1)

Since 2.0.0 (2026-12-01) GEM Shell skins dress Weather (the widget contract; the starter's README). Its `<style skin>` block (Widget.vue) declares its colours (`@colours weather`: background, text, secondary text, panels, edges and its three icon colours, its own `#hex`; weather.css reads them as `--my-*` with the old `--weather-*` names kept), its slots (`@slot`) and draws the backdrop.

**The weather and the night are states of the widget's root** (2.1.0): `sun`, `partly`, `cloud`, `fog`, `rain`, `snow`, `storm`, and `night` beside one of them at night ("rain night"). Every slot inside follows them: the sky, and the text if a skin wants it.

The backdrop ("Weather backdrop" in its settings) is a sky behind everything, the size of the widget, made of layer slots:

- `sky`: its gradient is the sky, its `::before` and `::after` the far and near clouds (or fog, or stars), drifting at two speeds. At night (`sky:night`) any weather is darkened and washed navy by itself (a brightness and a tint); a clear night and a partly cloudy night are looks of their own (pairs: `sky:sun:night`, `sky:partly:night`: a deep blue sky with stars).
- `sky-fx`: what falls or shines (rain and snow in two depths, the sun's rays turning; none at night).
- `sky-flash`: in a storm, now and then a soft flash of lightning.

Its pictures are in `skin-assets/`, made by `skin-assets/weather-scenes.py` (numpy and Pillow; seeded, so it remakes the same pictures). Each repeats exactly: the clouds and fog every 512 px across (four periods, 2048 px wide), rain and snow down their height, so a skin moves one by exactly one period on a loop and no seam shows. A skin of its own may use them, change the scenes, or draw none (the setting off: no sky at all).

## Host integration notes

- Networking argument inconsistency: `widget-sdk.ts` calls the net wrapper with `(widgetType, url, options)`, while `widgets/net/index.ts` declares `(widgetType, widgetId, url, init)` and passes four arguments to a three-argument bridge. A URL-only GET still reaches the bridge correctly (in the wrapper's widgetId position). Options can be lost. This widget uses the documented SDK call; no workaround or shell modification is included.
- Network abort/timeout is not in the local public SDK declaration. Responses from obsolete searches/locations are ignored; a stalled transport still needs host resolution.
- Lifecycle persistence retains the last report across suspension/remount, not application restarts. Refresh pauses with the lifecycle timer. Configuration persistence uses host events.
- CSS/browser reduced-motion is honored and updates live. Windows-to-WebView preference propagation needs verification in the real shell.
- English UI text remains for this first pass; location search language, forecast labels, and dates use the browser locale. Full translated UI remains future work.
- Actual shell loading and consent behavior must be verified in GEM Shell. Build and isolated preview do not prove host integration.
