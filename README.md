# Reach Systems Reel API Documentation

This repository hosts the **public API documentation** for ReelAPI, the API of Reach Systems' Reel Command-R. The documentation is automatically generated and deployed from the private development repository.

## For API Clients

**[Access the Interactive API Documentation](https://reach-systems-tech.github.io/reel-api-docs/)**

The documentation provides:

- **Comprehensive Schema Documentation** - Detailed request/response examples
- **Version Management** - Access documentation for different API versions
- **Version Comparison** - See the release notes and spec changes between any two versions
- **Search Functionality** - Quickly find the endpoints you need
- **Offline Documentation** - Download a self-contained archive for a specific API version

### Getting Started

1. Visit the [documentation](https://reach-systems-tech.github.io/reel-api-docs/)
2. Select the API version you are integrating against
3. Review the authentication requirements
4. Explore the available endpoints using the interactive interface
5. Before updating a reel, [compare your version with the new one](https://reach-systems-tech.github.io/reel-api-docs/compare.html)
6. Download the offline documentation archive if you need a local reference copy

To link to the newest docs, use <https://reach-systems-tech.github.io/reel-api-docs/latest/>. It always opens the latest version.

### Offline Documentation

Offline documentation is published as a version-specific ZIP archive.

Each archive contains:

- A self-contained Scalar API reference that can be opened directly in a browser
- The OpenAPI specification for that API version
- Required Scalar and Reach Systems branding assets

No web server or internet connection is required after the archive has been extracted.

Each archive contains documentation for a single API version.

## For Reach Developers

This repository is part of the **automated documentation deployment pipeline** and serves as the public-facing documentation host.

### Repository Purpose

- **Documentation Host** - Serves API documentation via GitHub Pages
- **Version Management** - Maintains multiple versions of API documentation
- **Offline Archives** - Provides downloadable documentation snapshots for individual API versions
- **Shared Assets** - Uses centralized CSS, JavaScript, and branding assets
- **Vendored Dependencies** - Stores the Scalar browser bundle used to build offline documentation
- **Automated Deployment** - Receives updates from the private development repository

### Workflow

- **Documentation Generation** - Triggered by version tags in the private repo
- **Offline Package Generation** - Builds a version-specific ZIP from the published `openapi.json`

### File Structure

```text
docs/
├── styles.css                  # Shared CSS for online documentation
├── scripts.js                  # Shared JavaScript functionality
├── icon.png                    # Shared branding asset
├── reel-command-r-wordmark.svg # Header wordmark (marketing artwork, do not redraw)
├── favicon.ico                 # Shared favicon
├── .nojekyll                   # Disables Jekyll processing
├── theme.js                    # Light or dark, its switch, and the header's home link
├── index.html                  # Landing page (generated, see tools/doc_templates.py)
├── latest/index.html           # Redirects to the newest version
├── versions.json               # Master list of available versions
├── compare.html                # Compare page: notes and changes between two versions
├── compare.js                  # Compare page logic
├── compare-offline.js          # Saves a comparison as one offline HTML file
├── release-notes.json          # Release notes of every version, for the landing and compare pages
├── internal-endpoints.json     # Endpoints only Reach uses, for the compare page
├── vendor/
│   ├── api-smart-diff/         # Vendored OpenAPI diff library (MIT)
│   │   ├── VERSION
│   │   ├── LICENSE
│   │   └── api-smart-diff.min.js
│   └── scalar/
│       ├── VERSION             # Vendored Scalar version
│       └── api-reference.js    # Scalar standalone browser bundle
├── downloads/
│   └── reelapi-docs-{version}-offline.zip
└── {version}/
    ├── index.html              # Scalar documentation page
    └── openapi.json            # OpenAPI specification
```

### Compare Page

`docs/compare.html?from=1.3.20&to=1.6.2` compares two published versions in the browser. It loads both `openapi.json` files and finds the changes with the vendored [api-smart-diff](https://github.com/udamir/api-smart-diff), and lists the release notes of every version in between.

The landing page and the header of every version page link to it. `scripts.js` adds the header link, so version pages already published have it too.

Download Offline Copy saves the comparison on screen as one HTML file. The browser builds it (`compare-offline.js`), so nothing is stored here per pair of versions.

The notes are written in the private repository (`app/api/doc_spec/release_notes.yaml`) and arrive in each `openapi.json` as `x-release-notes`. Publishing copies them from the newest spec into `docs/release-notes.json`:

```bash
python3 -m tools.release_notes --docs-dir docs
```

Endpoints only Reach uses are left out of the page's totals, and a checkbox shows them. Each `openapi.json` marks them with `x-reach-internal`, from the version after 1.6.2 on. Publishing updates `docs/internal-endpoints.json` from the newest marked spec, and keeps the endpoints no current version has:

```bash
python3 -m tools.internal_endpoints --docs-dir docs
```

To try the page locally, run `python3 -m http.server -d docs` and open <http://localhost:8000/compare.html>.

### Changing Styles or Scripts

The landing and compare pages link to their styles and scripts with a `?v=` taken from each file's content, so a browser doesn't pair a new page with an old script. Publishing updates it. After changing one of those files by hand, run this, or the pull request check fails:

```bash
python3 -m tools.asset_versions --docs-dir docs
```

### Generating an Offline Archive Locally

To generate an offline archive for an existing API version:

```bash
python3 -m tools.offline_docs \
  --docs-dir docs \
  --version 1.5.21
```

The generated archive will be written to:

docs/downloads/reelapi-docs-1.5.21-offline.zip