"""Repack JS while preserving the embedded sky, fonts, soundtrack and camera data."""
from pathlib import Path
root=Path(__file__).resolve().parent
page=root/'Changan.html'
html=page.read_text(encoding='utf-8')
src=root/'src'
start=html.index("'use strict';",html.index('const assets=['))
end=html.index('</script>',start)
code=''.join((src/f).read_text(encoding='utf-8') for f in ['render.js','physics.js','game.js','loader.js'])
page.write_text(html[:start]+code+html[end:],encoding='utf-8')
