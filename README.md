# Paper Cabinet

A build-free static site for a personal research-paper collection. It is ready for GitHub Pages: publish the repository root from the `main` branch.

## Update the catalog

1. Replace your downloaded Excel workbook with the new version.
2. From the repository folder, run:

   ```sh
   python3 scripts/import_catalog.py /path/to/Paper_Catalog.xlsx
   ```

3. Commit and push the changed `data.js`. GitHub Pages will update the site.

The importer expects these columns: `Article title`, `Authors`, `Journal (year)`, `Article link`, `Brief summary`, `Research area`, and `Year`.

`scripts/import_catalog.py` also assigns topic tags using `TOPIC_RULES`. Add terms or rules there when new research themes join the catalog. The page searches titles, authors, journals, summaries, areas, and those tags. In addition, `app.js` keeps Chinese and English research-question aliases in the search index, without displaying Chinese in the interface.

## Preview locally

Run `python3 -m http.server 8000`, then open `http://localhost:8000`.
