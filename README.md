# NPZD simulator

An NPZD model you can change in the browser: nitrogen in four boxes of one well-mixed body of sea
water (dissolved inorganic nitrogen N, phytoplankton P, zooplankton Z, detritus D), run for two
years with seasonal light. Arrow widths show the flows on the chosen day; every change reruns the
model.

**https://mchoblet.github.io/npzd/**

Made by Mathurin Choblet (Hereon) for a talk on NPZD models on 30 November 2026.

## Model

Equations and parameters from the NPZD exercise of the course *Introduction to Marine Ecosystem
Modelling* (University of Liège, 2025), after Soetaert & Herman (2009), *A Practical Guide to
Ecological Modelling*, section 2.9.1. Units: mmol N m⁻³ and days.

| flow | formula |
|---|---|
| uptake | μmax · P · f_I · f_N (or min(f_I, f_N)), f_I = I/(I + k_I), f_N = N/(N + k_N) |
| grazing | g_max · Z · P/(P + k_P) |
| faeces | p_f · grazing |
| excretion | e · Z |
| mortality | m · Z² (or m · Z) |
| mineralisation | r · D (NPZ: faeces + mortality return to N at once) |

Light: PAR = 540 + 440 sin(2πt/365 − 1.4) µEinst m⁻² s⁻¹. Start on 1 January with P = 0.5,
Z = 0.3, D = 0, N = total − 0.8. RK4 with dt = 0.05 d unless changed on the page.

## Files

- `index.html`: the whole page (no external resources, works offline). The model is the block
  between `// MODEL START` and `// MODEL END`.
- `test/reference.py`: the same model in Python (numpy).
- `test/compare.mjs`: runs the page's model and the Python reference for 14 cases and fails if they
  differ by 1e-6 or more (relative); also checks that the flows add up to the derivatives.
- `test/shots.sh`: headless Chromium screenshots at 360, 390, 768 and 1366 px.

```
node test/compare.mjs
bash test/shots.sh
```

The URL hash holds the settings that differ from the course run, e.g. `#npz`, `#lin`, `#min`,
`#constlight`, `#r=1&day=200`.
