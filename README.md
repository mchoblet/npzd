# NPZD simulator

An NPZD model you can change in the browser: nitrogen in four boxes of one well-mixed body of
water (dissolved inorganic nitrogen DIN, phytoplankton P, zooplankton Z, detritus D), run for two
years with seasonal light. The arrows are the rates, as wide as the rates on the chosen day, and every change reruns the
model. Four tabs: Questions (predict, then run), Rates (each rate's formula and parameters),
Budget (balances, the coupled equations, monthly table, CSV) and About.

**https://mchoblet.github.io/npzd/**

Made by Mathurin Choblet (Hereon) for a talk on NPZD models on 30 November 2026, built with
[Claude Code](https://claude.com/claude-code) (Anthropic).

## Model

Equations and parameters from the NPZD exercise of the course *Introduction to Marine Ecosystem
Modelling* (University of Liège, 2025), after Soetaert & Herman (2009), *A Practical Guide to
Ecological Modelling*, section 2.9.1. Units: mmol N m⁻³ and days.

| flow | formula |
|---|---|
| uptake | μmax · P · f_I · f_DIN (or min(f_I, f_DIN)), f_I = I/(I + k_I) with k_I = 140 W m⁻², f_DIN = DIN/(DIN + k_DIN) |
| grazing | g_max · Z · P/(P + k_P) |
| faeces | p_f · grazing |
| excretion | e · Z |
| mortality | m · Z² (or m · Z) |
| mineralisation | r · D (NPZ: faeces + mortality return to DIN at once) |

Light: PAR = 540 + 440 sin(2πt/365 − 1.4) W m⁻². The course code labels light in µEinst m⁻² s⁻¹,
but its comment (50 % of light is PAR) points to W m⁻², so the page uses W m⁻² with the course numbers
(the model block keeps the course comments). f_I depends only on I/k_I, so the label changes no
result. Start on 1 January with P = 0.5,
Z = 0.3, D = 0, DIN = total − 0.8. RK4 with dt = 0.05 d unless changed on the page.

## Files

- `index.html`: the whole page (no external resources, works offline). The model is the block
  between `// MODEL START` and `// MODEL END` (its code names the nutrient N).
- `v1.html`: the first version of the page (28 November 2026), kept as a fallback.
- `test/reference.py`: the same model in Python (numpy).
- `test/compare.mjs`: runs the page's model and the Python reference for 14 cases and fails if they
  differ by 1e-6 or more (relative). It also checks that the flows add up to the derivatives.
- `test/cards.mjs`: runs every button of the question cards and prints the numbers the card texts
  quote (ranges, peak dates, periods, time-step warning) and the sensitivity table. Recheck the
  card texts against it whenever a parameter or the model changes.
- `test/ui.sh` + `test/ui.html`: serves `web/` on localhost and clicks through the page in headless
  Chromium at 360, 390 and 1366 px (tabs, every card and guess, run bar, arrow tap, sliders, P–Z
  view, projector mode, hash links). It fails on any failed check or JS error.
- `test/shots.sh`: headless Chromium screenshots at 360, 390, 768 and 1366 px, including the tabs,
  the P–Z view, projector mode and dark mode.
- `test/tour.sh` + `test/tour.html`: the two phone screenshots (390 px, scale 2) of the tour slide
  of the talk: the top of the page after card 1's run, and card 1. Copy them to `talk/figures/`.

```
node test/compare.mjs
node test/cards.mjs
bash test/ui.sh
bash test/shots.sh
```

The URL hash holds the settings that differ from the course run, e.g. `#npz`, `#lin`, `#min`,
`#constlight`, `#r=1&day=200`, plus the open tab (`tab=arrows`, `budget`, `about`), the P–Z view
(`view=pz`) and projector mode (`present`, also the P key: bigger figures, Space plays, arrow keys
move the day).
