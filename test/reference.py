"""Python reference for the simulator's model (web/index.html, block MODEL START/END).

Same equations as npzd_check2.py (model_checks/) and NPZDModel_Full.Rmd, with every switch the
page offers. Reads a JSON list of cases on stdin, each {"name": ..., "p": {...}} with the page's
parameter names, and prints {name: {"N": [...], "P": [...], "Z": [...], "D": [...]}} with one
value per day (days 0..730).

    echo '[{"name": "course", "p": {}}]' | python3 reference.py
"""
import json
import sys

import numpy as np

np.seterr(all='ignore')  # a blown-up run (Euler, long dt) is reported as null values

DEFAULTS = dict(mu=0.5, kI=140, kN=3.0, g=1.0, kP=1.0, pf=0.3, ex=0.1, mq=0.4, ml=0.33, r=0.1,
                totN=15.8, npzd=True, quad=True, law='prod', light='season', dt=0.05,
                method='rk4')


def rhs(t, y, p):
    N, P, Z, D = y
    PAR = 540.0 if p['light'] == 'const' else 540 + 440 * np.sin(2 * np.pi * t / 365 - 1.4)
    fI = PAR / (PAR + p['kI'])
    fN = N / (N + p['kN'])
    lim = min(fI, fN) if p['law'] == 'min' else fI * fN
    U = p['mu'] * lim * P
    G = p['g'] * P / (P + p['kP']) * Z
    F = p['pf'] * G
    E = p['ex'] * Z
    M = p['mq'] * Z * Z if p['quad'] else p['ml'] * Z
    if not p['npzd']:  # NPZ: faeces and mortality return to N at once
        return np.array([E + M + F - U, U - G, (1 - p['pf']) * G - E - M, 0.0])
    Mi = p['r'] * D
    return np.array([E - U + Mi, U - G, (1 - p['pf']) * G - E - M, M - Mi + F])


def run(p, days=730):
    dt = p['dt']
    per = int(round(1 / dt))
    n = days * per
    y = np.array([p['totN'] - 0.5 - 0.3 - 0.0, 0.5, 0.3, 0.0])
    out = np.empty((days + 1, 4))
    out[0] = y
    for i in range(n):
        t = i * dt
        k1 = rhs(t, y, p)
        if p['method'] == 'euler':
            y = y + dt * k1
        else:
            k2 = rhs(t + dt / 2, y + dt / 2 * k1, p)
            k3 = rhs(t + dt / 2, y + dt / 2 * k2, p)
            k4 = rhs(t + dt, y + dt * k3, p)
            y = y + dt / 6 * (k1 + 2 * k2 + 2 * k3 + k4)
        if (i + 1) % per == 0:
            out[(i + 1) // per] = y
    return out


def main():
    cases = json.load(sys.stdin)
    res = {}
    for c in cases:
        p = {**DEFAULTS, **c.get('p', {})}
        o = run(p)
        bad = np.nonzero(~(np.abs(o) < 1e6).all(axis=1))[0]
        if bad.size:  # same convention as the page: no values after a stock leaves +-1e6
            o[bad[0]:] = np.nan
        res[c['name']] = {k: [float(x) if np.isfinite(x) else None for x in o[:, j]]
                          for j, k in enumerate('NPZD')}
    json.dump(res, sys.stdout)


if __name__ == '__main__':
    main()
