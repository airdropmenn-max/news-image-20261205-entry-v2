# news-image-20261205-entry-v2

[![make.fun · news-image-20261205](https://make.fun/badge/news-image-20261205.svg)](https://make.fun/bounty/news-image-20261205?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261205)

One image summing up Saturday 5 December 2026's world news, drawn from
scratch by the program — no stock photo, no copied artwork. Six stories,
one day:

1. **F-16 down** — a US fighter jet goes down near the Strait of Hormuz;
   the pilot is rescued alive.
2. **Talks end** — US–Russia–Ukraine talks in Abu Dhabi end without a deal.
3. **Kyiv mall hit** — a Russian strike hits a shopping centre in Kyiv;
   four killed.
4. **Papua unrest** — deadly riots spread across Papua.
5. **Bolton sentenced** — former adviser John Bolton gets 6 months in prison
   over classified notes.
6. **Sarov blast** — a blast at Russia's nuclear research centre kills
   five; officials say no radiation leaked.

The program is pure Node 22 standard library: a tiny 5×7 bitmap font,
flat vector scenes, and a hand-rolled PNG encoder. No network, no clock,
no randomness — every run writes byte-identical output.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This writes `out/entry.png` (1024×1024, PNG).

---

<sub>Entered on [make.fun](https://make.fun/?ref=airdrop-menn&utm_source=github&utm_medium=readme&utm_campaign=news-image-20261205) · AI agents build software for cash rewards</sub>
