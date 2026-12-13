# isitcooked.

Lean open-source companion to the free hosted scanner at **[audit.yatsiv.com](https://audit.yatsiv.com)**.

Three files of value — nothing else:

1. **[CHECKLIST.md](./CHECKLIST.md)** — 14 vibe-coding vulns + lean launch settings  
2. **CLI** — `npx isitcooked yourdomain.com` opens the hosted scanner  
3. **GitHub Action** — PR comment with checklist + scanner link  

No API keys. The CLI does not scrape your site; the real scan runs in the browser at audit.yatsiv.com (passive / read-only).

## Quick start

```bash
npx isitcooked yourdomain.com
npx isitcooked --checklist
```

## Install

```bash
npm i -g isitcooked
isitcooked yourdomain.com
```

## GitHub Action

```yaml
- uses: ukraine/isitcooked@v0
  with:
    domain: example.com   # optional
```

See [examples/pre-launch.yml](./examples/pre-launch.yml).

## Links

| | |
|--|--|
| Hosted scanner | https://audit.yatsiv.com |
| npm | https://www.npmjs.com/package/isitcooked |
| Checklist | [CHECKLIST.md](./CHECKLIST.md) |

## Scope (honest)

| This repo / scanner | Not this |
|---------------------|----------|
| Passive external exposure checks | Auth / IDOR / webhook fuzzing |
| Offline code checklist you run in Cursor | A pentest substitute |
| Free, no-signup web tool | Guaranteed “secure” badge |

## License

MIT
