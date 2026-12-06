# Third-Party Notices And Source-Data Rights

Teul's plugin code is licensed under the repository's `LICENSE`. That license
does not relicense the third-party libraries or source material described
below.

## Runtime Libraries

### Preact

- Component: `preact` with its React compatibility layer
- Bundled version: Preact 10.29.8
- Source: https://github.com/preactjs/preact
- License: MIT

```text
MIT License

Copyright (c) 2015-present Jason Miller

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### Lucide Icons (and Feather-Derived Icons)

Teul's `src/components/TeulIcons.tsx` embeds pinned SVG paths from Lucide
(`lucide-react` 1.24.0). Lucide is ISC-licensed, and a subset of Lucide icons
is derived from the MIT-licensed Feather icon set.

- Source: https://github.com/lucide-icons/lucide
- Bundled icon set version: 1.24.0
- License: ISC (with MIT for Feather-derived icons)

```text
ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

---

The MIT License (MIT) (for Feather-derived icons in Lucide)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
```

### APCA 0.1.9 Algorithm Port

Teul includes a TypeScript port of the sRGB luminance and contrast operations
from `apca-w3` 0.1.9, reviewed at upstream commit
`da50930ba8cf8a5ef85d1b269aeba3d83ad91a5a`. It is restricted in Teul to
self-illuminated sRGB web-content guidance, preserves the approved algorithm
constants and polarity, and is presented as experimental supplemental guidance
rather than a conformance standard.

`apca-w3` is distributed under the Limited W3 License. The full required
license, use restrictions, modification notice, and disclaimers are included
in [`APCA_LICENSE.md`](APCA_LICENSE.md) and distributed with Teul builds.

## Bundled Color And Source Data

### Sanzo Wada Color Combinations

Teul's bundled Wada dataset is derived from
[`dictionary-of-colour-combinations`](https://github.com/mattdesl/dictionary-of-colour-combinations),
an MIT-licensed digital dataset based on modern Seigensha CMYK recipes. The
upstream project credits
[Dain M. Blodorn Kim](https://sanzo-wada.dmbk.io/) for the original digital
compilation. The represented historical works and modern publisher material
are not relicensed by Teul.

```text
The MIT License (MIT)
Copyright (c) 2020 Matt DesLauriers

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE
OR OTHER DEALINGS IN THE SOFTWARE.
```

### Werner's Nomenclature Of Colours

Patrick Syme's 1821 second edition is public domain. Teul's current bundled
text and hex values are independently derived from the Getty Research
Institute public-domain scan at
https://archive.org/details/gri_c00033125012743312. Source plate hashes,
reviewed sample coordinates, and the reproduction method are documented in
`docs/WERNER_DERIVATION.md` and `scripts/werner-sampling/`.

### Radix Colors

Teul includes Radix Colors data pinned to `@radix-ui/colors` 3.0.0.
That package is MIT-licensed. Source and documentation:
https://www.radix-ui.com/colors.

```text
MIT License

Copyright (c) 2021 Radix

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Detailed Provenance

See the
[source provenance ledger](https://github.com/pauljunbear/Teul/blob/main/docs/SOURCE_PROVENANCE.md)
for reviewed sources, derivation methods, known limitations, and unresolved rights.
Distributed builds include the same ledger as `SOURCE_PROVENANCE.md`.
