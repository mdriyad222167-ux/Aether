# AETHER — Feel the Frequency

A browser-based audio visualizer starter built with React and Vite.

## Features
- Upload and play a local audio file (the file stays in your browser)
- Galaxy, Spectrum and Wave visualization modes
- Adjustable sensitivity and accent colors
- Fullscreen mode
- Responsive dark interface

## Run locally

1. Install Node.js (LTS): https://nodejs.org/
2. Open this folder in VS Code.
3. Open the terminal and run:

   ```bash
   npm install
   npm run dev
   ```

4. Open the local URL printed by Vite (usually http://localhost:5173).

## Build

```bash
npm run build
npm run preview
```

The production site is generated in the `dist` folder.

## Deploy to GitHub Pages

1. Create a GitHub repository named `aether`.
2. Upload/push the project files to the repository.
3. In GitHub, open **Settings → Pages**.
4. Under **Build and deployment**, choose **GitHub Actions**.
5. Add a workflow file at `.github/workflows/deploy.yml` with the contents below.
6. Push the workflow file. GitHub Actions will build and publish the site.

```yaml
name: Deploy AETHER to GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
      - run: npm install
      - run: npm run build
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist

  deploy:
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    needs: build
    steps:
      - uses: actions/deploy-pages@v4
        id: deployment
```

## Notes
- Audio is processed locally using the Web Audio API; there is no upload server.
- Browser support for audio formats depends on the browser and operating system.
- This is an initial MVP. It uses Canvas-based visual effects; a later version can add Three.js-powered 3D scenes.
