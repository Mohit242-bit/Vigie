# Notice

Vigie is original code. It was designed after studying public descriptions of existing tools and winning projects; no code was copied from them.

- **changedetection.io** (Apache-2.0) is an optional, separately-run companion (`CHANGEDETECTION_URL`). Vigie talks to its HTTP API only and bundles none of its code.
- **Data sources** are public: Devpost, Devfolio, Unstop and Luma listings, Hacker News "Who is hiring?" via the Algolia API, public careers boards (Greenhouse, Lever, Ashby), and pages archived by the Internet Archive. Each is fetched politely (robots.txt respected, rate-limited) and attributed in the UI. Vigie is not affiliated with any of them or with the companies shown in Replay.
- **City data** (`data/geo`) is derived from the GeoNames "cities" dataset (CC BY 4.0).
- Libraries are listed in `package.json`; all are permissively licensed.
