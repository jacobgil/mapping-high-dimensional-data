// The narration, in one place. Loaded after the scenes: each entry replaces the headline (first part) and the text under it
// (second part) of one beat, in playing order; chapter openers (the jump between years) are skipped.
// Source: the owner's editorial revision of 22 December 2026 ("Mapping high-dimensional data").
(function () {
  const F = window.F, sc = (id) => F.film.scenes.find((s) => s.id === id), beats = (id) => sc(id).beats.filter((b) => !b.intro);
  sc('bio').label = 'Biological examples'; sc('bench').label = 'Benchmark'; sc('bench').short = 'Benchmark';
  const P = F._pca || {};
  const T = {
    open: [null,
      ['Dimensionality reduction is used to visualize high-dimensional data, such as single-cell measurements from the brain.', 'Here: gene activity in thousands of individual cells.'],
      ['Each cell is described by thousands of numbers.', 'Each measured gene adds a dimension to that description.'],
      ['Dimensionality reduction replaces each long list with fewer coordinates.', 'For a map, we choose two: one horizontal and one vertical.'],
      ['The challenge is deciding which relationships to preserve.', 'Reducing thousands of dimensions to two can change who appears nearby and how far apart groups appear.'],
      ['We want similar cells to remain neighbors, while also preserving relationships between groups.', 'To understand how different methods approach this problem, we\u2019ll start with a simpler dataset.']],
    terms: [
      ['It has 360 points in eight groups. Those groups belong to two larger families.', 'This small example lets us inspect individual neighbors and the arrangement of whole groups.'],
      ['Select a point. These are its nearest neighbors in the original data.', 'After mapping, we can count how many remain among its nearest neighbors.'],
      ['Now select a group. Compare its distances to the other groups before and after mapping.', 'Does the map preserve which groups are near, which are far, and their relative separation?'],
      ['The two readouts measure neighborhood retention and agreement between group distances.', 'They describe this example; neither is a complete measure of a map\u2019s accuracy. We will compare four approaches: PCA, t-SNE, UMAP and AnchorMap.']],
    pca: [
      ['In 1901, Karl Pearson studied how to fit lines and planes to a cloud of points.', 'PCA finds a linear projection that retains as much variance as possible.'],
      ['First center the cloud.', 'The first principal axis is the direction along which the projected points have the greatest variance.'],
      ['The second axis captures the greatest remaining variance, subject to being perpendicular to the first.', ''],
      ['Together, these axes define the plane with the smallest total squared reconstruction error.', ''],
      ['Project each point perpendicularly onto that plane.', 'Its coordinates along the two axes become its position on the map.'],
      ['In this example, the projection retains the broad separation between the families.', `The variance readout tells us how much of the cloud\u2019s total variation lies in the plane. It does not tell us that every distance is preserved. Variance in the plane: ${P.KEPT}%.`],
      ['Differences perpendicular to the plane disappear.', `Points separated in those discarded directions can become neighbors on the map. Highlighting one point shows which of its neighbors are retained and which are introduced by projection. Of the 10 nearest map neighbors, ${P.REAL}% are among the 10 nearest in the data.`],
      ['PCA is also used before nonlinear mapping, often retaining dozens of components.', 'That reduces the size of the input while keeping more variation than a two-dimensional projection can.']],
    tsne: [
      ['t-SNE, introduced by Laurens van der Maaten and Geoffrey Hinton in 2008, changes the objective.', 'It aims to match neighborhood affinities rather than reconstruct the original coordinates.'],
      ['In the data, nearby points receive high affinity.', 'A separate distance scale for each point controls how broadly its neighborhood is weighted.'],
      ['On the map, affinity decreases with distance using a heavy-tailed curve.', 'Optimization adjusts the points so that pairs with high input affinity also have high map affinity. The update combines attraction weighted by the input affinities with repulsion determined by the current map.'],
      ['Here, the groups separate and many original neighbors remain together.', 'The neighborhood score measures how many; separation alone does not establish that the neighborhoods are correct.'],
      ['The arrangement of the families is less faithful.', 'Some groups that are far apart in the data appear close on the map.'],
      ['For pairs with negligible input affinity, there is little direct information about their original separation.', 'If we move two disconnected families farther apart without changing their neighborhood affinities, the objective has almost no new information with which to adjust the gap.'],
      ['A different random initialization can therefore produce a different arrangement.', 'PCA initialization and connections between neighborhoods can help retain broader structure, but they do not make map distances a calibrated measure of input distance.'],
      ['t-SNE is widely used to visualize images, cell profiles and other high-dimensional measurements.', 'Its emphasis on neighborhoods helps explain both what it reveals and what its distances can obscure.']],
    umap: [
      ['UMAP, introduced in 2018, builds a weighted neighborhood graph and then finds a low-dimensional layout for that graph.', ''],
      ['Each point uses a local offset and distance scale.', 'Nearby points receive strong connections; the scale adapts to local density so that a sparse region can still have substantial neighborhood connections.'],
      ['The connection from one point to another may differ from the reverse connection.', 'UMAP combines the two with a fuzzy union: a connection is strong if either direction gives it high weight.'],
      ['The result is a graph whose weighted edges summarize local relationships.', 'Its connectivity can also carry information about the larger organization of the data.'],
      ['UMAP places this graph in two dimensions using attractive updates along edges and repulsive updates from sampled pairs.', 'Its mathematical formulation compares input and map memberships using cross-entropy; negative sampling makes the implemented optimization efficient.'],
      ['The method works with a sparse graph and sampled repulsion rather than explicitly visiting every pair in every update.', 'Modern t-SNE implementations also avoid an explicit all-pairs calculation, using approximations such as trees or interpolation grids.'],
      ['In this example, the graph layout separates the groups and retains many neighbors.', 'As with t-SNE, the local score measures the result rather than assuming it from the method\u2019s objective.'],
      ['But the graph does not directly record all long-range distances.', 'If moving the families leaves the weighted graph unchanged, the embedding objective cannot distinguish their old separation from their new separation.'],
      ['This demonstration uses PCA initialization.', 'That gives the layout an initial separation between the families, although the final gap is not constrained to reproduce their original distance.'],
      ['With random initialization, the arrangement may change.', 'UMAP\u2019s broader structure depends on the graph, initialization and optimization, not initialization alone.'],
      ['UMAP is widely used for exploratory visualization.', 'Its graph can reveal neighborhood organization, but a gap between groups should not be read as a direct measurement of their biological difference.']],
    anchor: [
      ["Neighborhood methods leave some relationships between distant groups weakly constrained.", "AnchorMap adds information about those relationships to a t-SNE-style neighborhood objective."],
      ["AnchorMap first constructs a coarse layout from representative centers in the data.", "Individual points are placed around those centers, giving optimization a starting arrangement that already contains information about the broader geometry."],
      ["A t-SNE-style neighborhood objective encourages strongly connected points to remain close on the map.", "Each point\u2019s weights combine a narrow and a wide view of its neighborhood."],
      ["Sampled landmarks provide information about relationships beyond the immediate neighborhood.", "AnchorMap adjusts the layout to improve agreement between landmark distances in the map and their targets in the input. The landmarks are data points that move with the map; they are not fixed pins."],
      ["A second distance term compares the centers of groups formed at several resolutions.", "This constrains relationships between larger regions as well as between individual points. The groups are computed from the input features, not from biological labels."],
      ["The balance changes during optimization.", "The schedule controls when broader relationships influence the layout and how much freedom remains for local adjustments."],
      ["Watch the same points under the neighborhood and landmark objectives.", "This browser version is simplified: it starts from the coarse layout and applies those two terms. It omits the group-distance term, the shared updates and the final refinement."],
      ["After the run, we measure the same two properties as before.", "First, the share of each point\u2019s 10 nearest map neighbors that are among its 10 nearest in the data."],
      ["The distances between groups agree more closely with the input in this example.", "The score is the rank correlation between group-center distances in the data and on the map. It summarizes many pairs; a two-dimensional map can still distort individual distances."],
      ["A second run draws different centers and landmarks.", "After aligning the two maps by rotation and reflection, we measure how far the points moved and how closely the distances between points agree."],
      ["These are the core objectives of AnchorMap.", "AnchorMap also uses the shared updates, the group move and the final refinement described earlier. The next question is whether the result extends beyond this constructed example."]],
    bio: [
      ['Back to the brain: 23,822 cells from adult mouse cortex, mapped by t-SNE.', 'Colors are the cell types assigned in the original study. No method was given them.'],
      ['The same cells, mapped by AnchorMap.', 'We compare the distances between the 133 cell types in the data and on each map, and the share of each cell\u2019s nearest neighbors that is preserved.'],
      ['A second example: 3,450 people from 26 populations, mapped from a genetic representation.', 'UMAP separates many populations, but the arrangement does not necessarily preserve the distances between them in that representation.'],
      ['AnchorMap changes the broader arrangement while retaining population structure.', 'We can assess that change against both genetic distances and geographic information.'],
      ['Now compare the embedding with sampling locations.', 'For some populations, sampling location is a useful reference for ancestry; for others, migration and admixture make that comparison less direct. The animation connects the two displays. Its paths are not migration routes.'],
      ['Geography was not used to fit the embedding.', 'For the selected 16 populations, the displayed score compares the ordering of distances between population centers on the map with great-circle distances on the globe. Rotation and reflection align the display but do not change that score.']],
    bench: [
      ['We now compare methods across 179 datasets. Each point represents one method on one dataset.', 'Farther right means more of the original nearest neighbors remain neighbors on the map. Higher means stronger agreement in the ordering of pairwise distances.'],
      ['PCA and t-SNE illustrate different priorities.', 'The larger symbols show their mean scores across datasets; the smaller symbols show how much performance varies from one dataset to another.'],
      ['Add the other methods, using the same evaluation for each.', 'The boundary connects average results for which improving one score requires giving up some of the other.'],
      ['Now add AnchorMap.', 'Its position shows the balance it achieves between neighborhood retention and distance ordering. The labels give the measured averages.'],
      ['Averages can hide individual losses.', 'Show the datasets one by one to see where AnchorMap improves both scores, where it trades one for the other, and where another method does better.'],
      ['These are measured times to embed the 70,000 MNIST images.', 'The labels identify the implementation, hardware and settings, including whether the run was warmed up.'],
      ['Compare runtime separately with each quality measure.', 'This shows whether a faster implementation changes neighborhood retention, distance agreement, or both.'],
      ['Finally, the scaling test measures how runtime changes with dataset size.', 'The caption specifies the input dimension, hardware and operations included in the timing. The accompanying image is illustrative unless it is the actual measured embedding.']],
  };
  for (const id in T) { const b = beats(id); T[id].forEach((t, i) => { if (!t || !b[i]) return; b[i].cap = t[0]; b[i].sub = t[1]; b[i].big = false; }); if (b.length !== T[id].length) console.error('script.js: beat count differs in', id, b.length, T[id].length); }
})();
