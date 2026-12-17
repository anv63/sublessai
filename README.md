# SublessAI

| Path | What |
|---|---|
| `packages/cli/` | The `sublessai` npm package (hooks, guard, predict, heal). `npm test` runs 16 tests incl. simulated hook sessions. |
| `web/` | Landing page at sublessai.tech (Next.js + Tailwind v4 + Motion + Lenis). `npm run dev`. |
| `design-system/` | Locked design tokens / guidelines. |

`web/src/lib/predict.ts` and `heal.ts` are mirrored in `packages/cli/src/` — keep them in sync.

## Release the CLI

```bash
cd packages/cli
npm test
npm login
npm publish --access public   # then `npx sublessai init` works for everyone
```

## Deploy the site (Heroku)

The root `package.json` + `Procfile` build and serve `web/`:

```bash
heroku login
heroku create sublessai            # or your preferred app name
git push heroku main
heroku domains:add sublessai.tech  # then point DNS at the target Heroku prints
```
