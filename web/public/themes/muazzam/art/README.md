# Portal v4 art slots

Drop the 6 generated WebP artwork files here using these exact filenames; the
Portal v4 home view and CSS read these paths directly:

| File | Slot | Recommended size |
| --- | --- | --- |
| `hero-classic.webp` | Center hero banner (also page backdrop) | 1344×756 or larger |
| `card-news.webp` | 5-card strip: NEWS | 896×504 |
| `card-guides.webp` | 5-card strip: STARTER GUIDE | 896×504 |
| `card-downloads.webp` | 5-card strip: DOWNLOADS | 896×504 |
| `card-community.webp` | 5-card strip: COMMUNITY | 896×504 |
| `card-support.webp` | 5-card strip: SUPPORT | 896×504 |

The files currently present are temporary WebP copies of the v3 artwork so the
page has real images and no dead links before the generated art is dropped in.
Keep the left third of the hero relatively dark/quiet: the headline and buttons
sit there over a gradient veil. No raster frame overlays are required; panel
borders and corner filigree are CSS gradient borders plus `frame-corner.svg`.
