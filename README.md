# Christmas Projects

## Presentation

The presentation can be launched with

```shell
python code/presentation/presentation.py
# or
make presentation
```

## Projects

Code for each project can be in the `code` folder.


### Christmas Tree - Python

A Christmas tree with turtle graphics.

To run:
```shell
python code/christmas-tree.py
```

### Snowman - Python

A snowman with turtle graphics``

To run:
```
python code/snowman.py
```


## Running Docs Site Locally

This repository uses submodules.
To ensure you have everything you need, clone recursively:
```shell
git clone --recursive https://github.com/CoderDojoBrighton/christmas-projects.git
```

We use the static site generator [Hugo](https://gohugo.io/).
You can find the installation instructions [here](https://gohugo.io/installation/).

To run the docs:
```shell
hugo serve
# Or
make docs
```
This should live-reload as you edit content.


## Editing Tips

The docs site uses the following layout:

```
christmas-projects
├─ hugo.toml - Site settings
├─ content/
|  ├─ _index.md - Main page content
|  ├─ docs/
|  |  ├─ python/
|  |  |  ├─ _index.md - Python page contents. Defines sidebar settings
|  |  |  ├─ project-name
|  |  |  |  ├─ _index.md - Content for project-name 
```

Hugo uses [Markdown](https://www.markdownguide.org/basic-syntax/).

Additionally, [shortcodes](https://gohugo.io/content-management/shortcodes/) can be used - essentially templates for content.
For example, highlightable code blocks, YouTube video player and Gists.
The theme we use provides [additional shortcodes](https://hugo-book-demo.netlify.app/) for things like mermaid diagrams, hints and expandable sections.

Photos should be added to `static/project-name/...`.
They can then be added to a page like this:
```markdown
![Description here](/christmas-projects/project-name/...)
```

## Python Turtle Editor

The snowman and Christmas tree tutorials include an inline Python editor. It uses Pyodide and a small browser turtle shim: Python runs in a Web Worker, which sends drawing operations to a canvas. Pyodide and the editor libraries load from pinned CDNs when needed; there is no build step. The `static/turtle/dev/studio.html` page is a developer harness and is not part of site navigation.

Run the site locally with `make docs` (or `hugo server`). For the GitHub Pages subpath, build with `hugo --gc --minify --baseURL https://bred1810.github.io/christmas-projects/`. Run the automated suite with `make test-turtle` or `cd tests/turtle && npm test`.

### Adding a tutorial step

1. Add a step to `data/turtle/snowman.yaml` or `data/turtle/tree.yaml`, with `id`, `title`, `task`, cumulative `code`, new-line `ghost`, `hints`, `learn`, `concepts` and `explainOpen`. Each project also has a top-level `prelude` field: the import/window-setup code pre-filled into the editor at the first step. Window setup is not a tutorial step — the prelude is hidden from the step list, never ghost-typed and never checked off, so the first step starts straight at the drawing code.
2. Add its `done` check to `static/turtle/js/tutorials/{project}-checks.js`.
3. Add line explanations in `static/turtle/js/explain.js`.
4. Add the prose section with `{{< turtle-step project="..." step="..." >}}`.
5. Add any goal image under `static/` and refer to it from the YAML.
6. Run `npm test` in `tests/turtle` and check the site with `hugo server`.

To add a whole project, add the YAML and checks file, load its script from `layouts/shortcodes/turtle-studio.html`, add the shortcode to its page, and provide a world rectangle, prose and any images. The slider controls playback; `t.speed()` is accepted but ignored. Stop terminates the worker, Restart replays the program, and loops have operation/time limits. `turtle.done()` is a no-op. In the code header, **↺ Reset** restores the editor to the saved snapshot of the user's code from when they entered the current step (falling back to the step's starter code) without clearing tutorial progress, and **↺ Reset all** clears code, saved snapshots, completed steps, taught concepts and hints for the current tutorial only (while keeping the speed slider, tour state and other tutorials). Progress and editor settings use `christmasTurtle.v1.*` localStorage keys; storage failures are silent.

