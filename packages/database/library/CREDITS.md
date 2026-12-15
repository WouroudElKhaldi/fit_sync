# Where the library comes from

`exercises.json` is built by `build.mjs`. Nothing in it is made up by the script: each part has a source, and everything that needs a credit shows it in the app, next to the picture or text.

| What | Source | License |
|---|---|---|
| Names, steps, muscles and levels of most exercises | [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (text only, not its photos) | Unlicense |
| Drawings, some videos, and the text of exercises the first source does not have | [wger](https://wger.de) and its contributors | CC0, CC BY, CC BY-SA. Author and license are stored with each one |
| Real photos in `photos/` | Wikimedia Commons, Flickr, rawpixel. Scaled down | CC0, public domain, CC BY, CC BY-SA. See `photos.json` for every author, license and link |
| The body with its muscles (`packages/shared-types/src/body.ts`) | [react-native-body-highlighter](https://github.com/HichamELBSI/react-native-body-highlighter) | MIT |
| The animated figure, and the texts about muscles and equipment | made for FitSync | same as this repository |

Photos stay under their own license when you reuse them. A CC BY-SA photo stays CC BY-SA.

## Change it
- Texts about muscles and equipment: `reference.mjs`
- Which photo belongs to which exercise: `photos.mjs`. Look at a photo before you add it, and write its author, license and link in `photos.json`
- Then `npm run library:update -w @fitsync/database`. The API loads the new version when it starts, and existing plans stay as they are

## The license of the body map
MIT License, Copyright (c) 2022 ELABBASSI Hicham

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
