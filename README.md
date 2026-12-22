# Mapping high-dimensional data

An animated, seven-minute history of dimensionality reduction: PCA, t-SNE, UMAP and AnchorMap, with the maths,
biological examples and benchmark results.

**Watch it:** https://jacobgil.github.io/mapping-high-dimensional-data/

It plays by itself with sound, or you can step through it (space pauses, the arrow keys step).

## What is in this repository

A static site: `index.html`, the scene scripts (`s*.js`), a small rendering engine on three.js, the map coordinates
shown in the biological examples (`data/`) and the music (`music/`). There is no build step; serve the folder with any
static web server.

The t-SNE and AnchorMap runs in the technical chapters are simplified versions computed live in the browser on a small
constructed example. The biological examples and the benchmark show maps and scores computed offline.

AnchorMap itself: https://jacobgil.github.io/anchormap

## Credits

Music: "Aurora", "Borealis" and "Petrichor" by Scott Buckley (www.scottbuckley.com.au), released under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Data shown in the film:

- Human middle temporal gyrus, 15,603 single nuclei: R. D. Hodge et al., Nature 573, 61 (2019); Allen Institute for Brain Science.
- Adult mouse cortex, 23,822 cells: B. Tasic et al., Nature 563, 72 (2018), as prepared by D. Kobak and P. Berens,
  Nature Communications 10, 5416 (2019).
- Human populations: 1000 Genomes Project.

Only two-dimensional map coordinates and annotation colours derived from these data sets are included here, not the
data themselves.
