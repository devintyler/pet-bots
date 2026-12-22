#!/usr/bin/env python3
"""Copy the home page to where it is served, with a new version on every module, texture and data URL.

    /home/devin/pet-env/bin/python publish.py /home/devin/Friend/pet-bots/build-web/web/home

Without this a browser may keep an old module after a reload and mix it with new ones. index.html gets the version
(for the fetches in home.js) and an import map (for the modules' imports of each other).
"""
import json, shutil, sys, time
from pathlib import Path

HERE = Path(__file__).parent
FILES = ["*.js", "*.json", "README.md", "scenes/*.js", "textures/**/*", "vendor/*"]


def main(dest):
    dest, version = Path(dest), time.strftime("%Y%m%d%H%M%S")
    modules = []
    for pattern in FILES:
        for src in HERE.glob(pattern):
            if not src.is_file():
                continue
            rel = src.relative_to(HERE)
            (dest / rel).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(src, dest / rel)
            if src.suffix == ".js":
                modules.append(rel.as_posix())
    html = (HERE / "index.html").read_text()
    imports = {"imports": {f"./{m}": f"./{m}?v={version}" for m in sorted(modules)}}
    head = f'<script>window.__V = "{version}"</script>\n<script type="importmap">{json.dumps(imports)}</script>'
    for old, new in [("<!-- version -->", head), ('src="home.js"', f'src="home.js?v={version}"'), ('src="hold.js"', f'src="hold.js?v={version}"')]:
        assert old in html, old
        html = html.replace(old, new)
    (dest / "index.html").write_text(html)
    print(f"published {version} -> {dest}")


if __name__ == "__main__":
    main(sys.argv[1])
