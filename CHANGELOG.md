# Changelog

All notable changes to this project will be documented in this file. It is written by [Release Please](https://github.com/googleapis/release-please) from the commit messages.

## [3.13.0](https://github.com/hsborges/bibtex-normalizer/compare/v3.12.2...v3.13.0) (2026-12-29)


### Features

* scroll long lines in the editor instead of wrapping them ([827f866](https://github.com/hsborges/bibtex-normalizer/commit/827f866da2556bcf4a7eac0af020c79a3a277de2))
* use a smaller font in the editor on phones ([c362898](https://github.com/hsborges/bibtex-normalizer/commit/c3628980669578d4224432c853b1e978e2bf91a6))


### Bug Fixes

* highlight entries in parentheses or with the key on the next line ([9e03193](https://github.com/hsborges/bibtex-normalizer/commit/9e03193a0b779b42900cba736b4984ea4a9b52d6))
* shorten the placeholder of the editor to fit on phones ([bbf36c4](https://github.com/hsborges/bibtex-normalizer/commit/bbf36c41e5cdf3ca786033188f04ec23140760aa))

## [3.12.2](https://github.com/hsborges/bibtex-normalizer/compare/v3.12.1...v3.12.2) (2026-12-29)


### Bug Fixes

* update the image and tags of the shared links ([d95244f](https://github.com/hsborges/bibtex-normalizer/commit/d95244f919b8abc790a5ea6845b7eb7623e53e42))

## [3.12.1](https://github.com/hsborges/bibtex-normalizer/compare/v3.12.0...v3.12.1) (2026-12-29)


### Bug Fixes

* make the controls easier to tap, point at and identify ([8918a93](https://github.com/hsborges/bibtex-normalizer/commit/8918a9356cfc01136272c78c6064465d35761a11))
* rewrite the texts of the pages to say what each option does ([afe13a0](https://github.com/hsborges/bibtex-normalizer/commit/afe13a0c240662e29e515d5f82637172b7e52721))
* say in the tour only what changes in its example ([28f3865](https://github.com/hsborges/bibtex-normalizer/commit/28f386595d16257e579a9055d5f1de77fac6dc68))

## [3.12.0](https://github.com/hsborges/bibtex-normalizer/compare/v3.11.0...v3.12.0) (2026-12-29)


### Features

* add a standard format for venues to the skill ([6206d80](https://github.com/hsborges/bibtex-normalizer/commit/6206d801b7de080ceb559fad0d7c855ffc20395e))
* change venues only with a high degree of certainty ([5ab4488](https://github.com/hsborges/bibtex-normalizer/commit/5ab4488c1d9869ea959ac6e57ba52c43c04ee281))
* confirm venue names on the web and add a standard format to the skill ([47adc6d](https://github.com/hsborges/bibtex-normalizer/commit/47adc6dd402f8481121cdc2395984314b9044c72))


### Bug Fixes

* do not read accented words and acronyms as Roman editions ([c68734e](https://github.com/hsborges/bibtex-normalizer/commit/c68734eda0e7ee0da0ea5922877ad71240f0ca0c))
* read a two-digit year at the end of an acronym ([7fc8951](https://github.com/hsborges/bibtex-normalizer/commit/7fc895164595803c78bb1461010d50ccdfd11976))

## [3.11.0](https://github.com/hsborges/bibtex-normalizer/compare/v3.10.0...v3.11.0) (2026-12-29)

### Features

* search DBLP for the missing fields ([5de1205](https://github.com/hsborges/bibtex-normalizer/commit/5de1205476de17dd8d5c86e80341fb10fd377cf2))

### Bug Fixes

* decode the DOI that DBLP gives ([2040493](https://github.com/hsborges/bibtex-normalizer/commit/20404937c22e4e575f5755595bc52405a34e9b3e))
* do not ask OpenAlex only for a DOI ([1482fed](https://github.com/hsborges/bibtex-normalizer/commit/1482fed974a2228877d84e0685b1801d73b73138))

## [3.10.0](https://github.com/hsborges/bibtex-normalizer/compare/v3.9.0...v3.10.0) (2026-12-28)

### Features

* complete the entries with their DOI and as each one is found ([5b7e4e5](https://github.com/hsborges/bibtex-normalizer/commit/5b7e4e5836d9241bdd3b8dc6bec16034fb10ef74))

### Bug Fixes

* do not let a search change another file or the text around an entry ([2a578b5](https://github.com/hsborges/bibtex-normalizer/commit/2a578b58a2513b967d8751cacd8971a58272890d))
* keep a DOI that is only in the address ([83cef17](https://github.com/hsborges/bibtex-normalizer/commit/83cef173a3495af584dc7c0eaa67a335a16258ca))
* read the DOI of an address up to the braces that end it ([1000fdc](https://github.com/hsborges/bibtex-normalizer/commit/1000fdcb02929738277b7679476cdb52c1127a82))

## [3.9.0](https://github.com/hsborges/bibtex-normalizer/compare/v3.8.1...v3.9.0) (2026-12-25)

### Features

* show on the home page how to use the app with coding agents ([c87a247](https://github.com/hsborges/bibtex-normalizer/commit/c87a247936b2148b048bafe8ade6e946b35e427d))

### Bug Fixes

* include the button styles in the first HTML ([83b0395](https://github.com/hsborges/bibtex-normalizer/commit/83b03957b154957b53910abf5e2075f56d54791b))
* tell screen readers when the copy of the command is blocked ([1f12933](https://github.com/hsborges/bibtex-normalizer/commit/1f12933980ffb849c50005cea84b008b00fd6604))

## [3.8.1](https://github.com/hsborges/bibtex-normalizer/compare/v3.8.0...v3.8.1) (2026-12-25)

### Bug Fixes

* add the file that verifies the site in Google Search Console ([437cf1a](https://github.com/hsborges/bibtex-normalizer/commit/437cf1aa91f58eb667811550728ae51d4c5afc4f))

## [3.8.0](https://github.com/hsborges/bibtex-normalizer/compare/v3.7.0...v3.8.0) (2026-12-25)

### Features

* add an agent skill to normalize BibTeX files ([46e91a7](https://github.com/hsborges/bibtex-normalizer/commit/46e91a7712bce031a0cbaea2d3788bdfb64e0b4d))
* add llms.txt with instructions for agents ([7adc6c9](https://github.com/hsborges/bibtex-normalizer/commit/7adc6c90d03a92468b974bc6657f1de3e86b3744))
* describe each page to search engines ([76b5297](https://github.com/hsborges/bibtex-normalizer/commit/76b5297b3256b10282b3bd477d3b88b976a8b2fd))

### Bug Fixes

* list only final addresses in the sitemap ([e124882](https://github.com/hsborges/bibtex-normalizer/commit/e124882cb927bb1cf73744366aadae6a1ffe63d8))
* mark the main content of the pages and underline the link in the About text ([b865613](https://github.com/hsborges/bibtex-normalizer/commit/b865613109c302c80da7dc22852e319a5e110a0e))
* name the logo link and the editor field for screen readers ([89b6b27](https://github.com/hsborges/bibtex-normalizer/commit/89b6b2723b2f4fce6363b8956c7dd6148335a491))
* warn about unknown fields in the skill and accept repeated years ([4fd9ab4](https://github.com/hsborges/bibtex-normalizer/commit/4fd9ab4e48f783f5c6cc7047008129b1d5e84885))

## [3.7.0](https://github.com/hsborges/bibtex-normalizer/compare/v3.6.0...v3.7.0) (2026-12-24)

### Features

* show the number of entries with problems ([50ee6b1](https://github.com/hsborges/bibtex-normalizer/commit/50ee6b16082176d8f3402865b4ddf41807d5c60a))
* warn about arXiv preprints instead of reporting missing fields as errors ([6e49918](https://github.com/hsborges/bibtex-normalizer/commit/6e49918a76acc5d2328111cacf9377c0e74a44da))

### Bug Fixes

* use the same rule for arXiv preprints in the linter and the web search ([21b935f](https://github.com/hsborges/bibtex-normalizer/commit/21b935f1b4c6c31792bc5f9acc0c37434b331880))

## [3.6.0](https://github.com/hsborges/bibtex-normalizer/compare/v3.5.0...v3.6.0) (2026-12-24)

### Features

* find missing fields from the command line ([bacc15c](https://github.com/hsborges/bibtex-normalizer/commit/bacc15c46a457df02088cb6615d7caaa1d6a00f5))
* remove "Proceedings of the" from booktitle ([f94cd35](https://github.com/hsborges/bibtex-normalizer/commit/f94cd351382b47b10c11ebbf1f626eb828aee9e9))

### Bug Fixes

* count only searchable entries in the command line progress ([3530f4f](https://github.com/hsborges/bibtex-normalizer/commit/3530f4fddc9584622e355bbab97ae079c897805a))
* remove repeated "Proceedings of the" with braces in one run ([2eda489](https://github.com/hsborges/bibtex-normalizer/commit/2eda489a21a27de3a7c568c1282e13cfb2d4407d))

## [3.5.0](https://github.com/hsborges/bibtex-normalizer/compare/v3.4.0...v3.5.0) (2026-12-24)

### Features

* ask before Find missing in a dialog of the app ([f644117](https://github.com/hsborges/bibtex-normalizer/commit/f64411717167b2a2ada671e2b967f5d7c4cea54c))
* search doi.org and OpenAlex for missing fields ([0c3141b](https://github.com/hsborges/bibtex-normalizer/commit/0c3141b4341e69641db6a6c343972f0ba263bef4))

### Bug Fixes

* check the values of doi.org and OpenAlex records ([2007fe8](https://github.com/hsborges/bibtex-normalizer/commit/2007fe892e7948ff4aec978d7be48dcddf4964d5))

## [3.4.0](https://github.com/hsborges/bibtex-normalizer/compare/v3.3.0...v3.4.0) (2026-12-24)

### Features

* normalize pages, months, editors and DOIs ([9b5be37](https://github.com/hsborges/bibtex-normalizer/commit/9b5be37e048b014ec583c9af2e0294d87544a530))
* remove the beta badge ([0d2b855](https://github.com/hsborges/bibtex-normalizer/commit/0d2b855709a8c87efd3c086cd8bb737eccf435ff))
* report keys repeated in another case and badly separated names ([93575d6](https://github.com/hsborges/bibtex-normalizer/commit/93575d629f92e1fb0a4a081bbdb666293e4e6708))

### Bug Fixes

* accept keys with parentheses, brackets or # ([9f8edb2](https://github.com/hsborges/bibtex-normalizer/commit/9f8edb204d216a8818373ec6652deebe8585f5cd))
* accept valid values that the linter reported as errors ([7f5d3bd](https://github.com/hsborges/bibtex-normalizer/commit/7f5d3bdc50e938a61a731db1528c2bb43fbf4c7e))
* address the review of the normalized values ([f52678e](https://github.com/hsborges/bibtex-normalizer/commit/f52678ee7feec5b040466cc7f022256d5e1bf5b7))
* do not merge entries when a brace is missing before an entry in parentheses ([265934c](https://github.com/hsborges/bibtex-normalizer/commit/265934cd92cf9b8ce34efe81e4c47a6528affaea))
* do not search arXiv preprints that use journaltitle ([b277a2c](https://github.com/hsborges/bibtex-normalizer/commit/b277a2c884436552ad62275f0b1383962d63fd92))
* highlight entries whose key has parentheses, brackets or # ([1dfb048](https://github.com/hsborges/bibtex-normalizer/commit/1dfb0487a212f3df87e147de81874a0e765583f5))
* keep the fields that identify the work ([e846a62](https://github.com/hsborges/bibtex-normalizer/commit/e846a6298e3aa5a2b41937834d908d9d20899d3f))

## [3.3.0](https://github.com/hsborges/bibtex-normalizer/compare/v3.2.0...v3.3.0) (2026-12-24)

### Features

* find missing fields on Crossref ([58045d1](https://github.com/hsborges/bibtex-normalizer/commit/58045d123ebb6506850ae53a8b9b90ec83c9fd1c))
* remove unnecessary fields by default ([0bc6167](https://github.com/hsborges/bibtex-normalizer/commit/0bc6167cda0ea08fe17461b0e85dc021c560d70e))
* require by default only the fields that identify a work ([3ed0fbe](https://github.com/hsborges/bibtex-normalizer/commit/3ed0fbeede770eb3b688acf1fd869c3e3866a646))

### Bug Fixes

* keep the archive of an eprint ([aff384e](https://github.com/hsborges/bibtex-normalizer/commit/aff384e45311cfa70723cc2971c0ac4e3767f82a))
* match works by whole names and add cached fields on search ([2288ab8](https://github.com/hsborges/bibtex-normalizer/commit/2288ab8e8c6f5ef492b92716f208231e972227d1))
* wrap long field groups in the settings on small screens ([40fb9f9](https://github.com/hsborges/bibtex-normalizer/commit/40fb9f9a597a3b74c53a9a145e1a5ce499c28fbf))

## [3.2.0](https://github.com/hsborges/bibtex-normalizer/compare/v3.1.0...v3.2.0) (2026-12-24)

### Features

* check and normalize files from the command line ([2b289e9](https://github.com/hsborges/bibtex-normalizer/commit/2b289e9ca9aebd74038dd37baf1c0b3b02be96e5)), closes [#41](https://github.com/hsborges/bibtex-normalizer/issues/41)
* name the download after the opened file ([aae8438](https://github.com/hsborges/bibtex-normalizer/commit/aae84385332d6a5e516652a85e7a62ac491ee45e))

### Bug Fixes

* keep printed files apart and pass the check on warnings alone ([ff463b2](https://github.com/hsborges/bibtex-normalizer/commit/ff463b27cf4e0be3047c934532d7e68cc5792d33))
* name the cause of syntax errors and catch a missing comma after the key ([d0dd933](https://github.com/hsborges/bibtex-normalizer/commit/d0dd9330c1ea2284429f044da8108ec7d7d070cd))
* name the right cause for more syntax errors ([27dc338](https://github.com/hsborges/bibtex-normalizer/commit/27dc33865b1585d55bdf5eeb554be98ad5f5fedd))

## [3.1.0](https://github.com/hsborges/bibtex-normalizer/compare/v3.0.0...v3.1.0) (2026-12-24)

### Features

* improve the editor workflow ([f1aa972](https://github.com/hsborges/bibtex-normalizer/commit/f1aa972489d4b82b02b674084140a3c621b6b1bb))
* let the editor reach the footer ([d3edcbb](https://github.com/hsborges/bibtex-normalizer/commit/d3edcbb729561e47d596fcbb3c2d5adb345af2f1))
* match the About page to the home page ([8a5ee05](https://github.com/hsborges/bibtex-normalizer/commit/8a5ee05c3b04126a9a37d7f795bb0e2d4a05be34))
* size the logo per page ([440a6d2](https://github.com/hsborges/bibtex-normalizer/commit/440a6d271e29d37bcb0f307eae49f1997dca2171))
* tidy up the home page, settings and wording ([8b8909d](https://github.com/hsborges/bibtex-normalizer/commit/8b8909d0d895fe4da6825c76d7667213f1b892db))

### Bug Fixes

* adjust controls and layouts to the larger text ([29c4cee](https://github.com/hsborges/bibtex-normalizer/commit/29c4ceee3100f24334d7b3eb702e7d02bccc746b))
* choose the line breaks of the editor messages ([a8823f1](https://github.com/hsborges/bibtex-normalizer/commit/a8823f15ca716c206797fabf579eda29e4d863ca))
* improve text size and contrast ([3a97fc9](https://github.com/hsborges/bibtex-normalizer/commit/3a97fc9ae2a7df1abeef9e2276303e083ae4db6c))
* keep the copied text while the clipboard is pending ([4cea9b3](https://github.com/hsborges/bibtex-normalizer/commit/4cea9b3890eceb07ad6d5d5e8b676e6e695eecab))
* make the editor controls work as they look ([ff4b94f](https://github.com/hsborges/bibtex-normalizer/commit/ff4b94ff4875f810e794167d6b0711ee5387ab30))
* read files the same way on the home page and align wrapped features ([c2780b0](https://github.com/hsborges/bibtex-normalizer/commit/c2780b009ebb205481f22b831ff58b3f2bcbf28f))
* report unreadable files and keep the issue bar on one line ([505085f](https://github.com/hsborges/bibtex-normalizer/commit/505085fe1706b9f54995ea222a95738a2b827fd6))

## [3.0.0](https://github.com/hsborges/bibtex-normalizer/compare/v2.4.1...v3.0.0) (2026-12-24)

### ⚠ BREAKING CHANGES

* upgrade to Next 16, React 19 and TypeScript 7

### build

* upgrade to Next 16, React 19 and TypeScript 7 ([079245e](https://github.com/hsborges/bibtex-normalizer/commit/079245e2262944bd9499aec1590b9bb219949d84))

### Features

* show progress in the editor tour ([a977d80](https://github.com/hsborges/bibtex-normalizer/commit/a977d80ac515c91a624673f56e96c8d1c615c91f))

### Bug Fixes

* accept fields inherited through crossref ([9d0e899](https://github.com/hsborges/bibtex-normalizer/commit/9d0e899043b9505f2be18d76d439ed1d76bcacc8))
* accept more valid page and month formats ([1bdea79](https://github.com/hsborges/bibtex-normalizer/commit/1bdea798844467c44d299b00393866e2b0baed4d))
* apply single regular expression flags ([5f1036e](https://github.com/hsborges/bibtex-normalizer/commit/5f1036e7fdc629daea0b6bae764e9a6c1e98db16))
* clear the flags and the stored value with the validator pattern ([75ad212](https://github.com/hsborges/bibtex-normalizer/commit/75ad21218bc365fa8ca40d2c75d6b41fea29b0c1))
* close parenthesised entries that end in an unbraced value ([ca7f462](https://github.com/hsborges/bibtex-normalizer/commit/ca7f4626acb6517d81025ac92751285d8c649a92))
* close unterminated values before caching them ([0b5ed11](https://github.com/hsborges/bibtex-normalizer/commit/0b5ed11da1213a5776ea272c7ab98ab74a6b7757))
* complete fields without value or closing braces ([47d1859](https://github.com/hsborges/bibtex-normalizer/commit/47d185981c59f87879ebad9fa242d87a790ea577))
* do not empty unknown entry types when removing fields ([d292478](https://github.com/hsborges/bibtex-normalizer/commit/d292478f16331e8d1ac2886768e95ad3d895c004))
* do not match cached entries that share only the key ([8ada53d](https://github.com/hsborges/bibtex-normalizer/commit/8ada53da4a49d7594fd15859c7387fcd92ae438b))
* do not reorder shared field definitions in settings ([f92f705](https://github.com/hsborges/bibtex-normalizer/commit/f92f705fafb64ac78aec13851db021d655208a3a))
* do not restore inherited fields or fields of disabled entry types ([05eca2d](https://github.com/hsborges/bibtex-normalizer/commit/05eca2dc0ef02ffb76f63b3ab7cd0d71dc509f2b))
* do not write "undefined" as a missing key ([1f7ee2d](https://github.com/hsborges/bibtex-normalizer/commit/1f7ee2d6adfda65a677aae6474f78944ba7c3c6f))
* end [@string](https://github.com/string), [@preamble](https://github.com/preamble) and [@comment](https://github.com/comment) blocks at their own delimiter ([4574536](https://github.com/hsborges/bibtex-normalizer/commit/457453620c1daab97a16c2f0d569034595522a37))
* format author names as "Last, First" ([95b5dfa](https://github.com/hsborges/bibtex-normalizer/commit/95b5dfa30ecc4a50c311cdd8180a0603d653e4ff))
* handle self references and empty booktitles in crossref ([10dc091](https://github.com/hsborges/bibtex-normalizer/commit/10dc091b28f21c290fba86e8127977c7244f1bd3))
* ignore corrupt entries in the cache ([232b420](https://github.com/hsborges/bibtex-normalizer/commit/232b4207c73f861acd3a745b5a105461d9ed014e))
* ignore parentheses inside quotes in [@string](https://github.com/string) and [@preamble](https://github.com/preamble) ([cb144a2](https://github.com/hsborges/bibtex-normalizer/commit/cb144a2ebcf4ad6bbbcde3b380e57e378a7fbb8d))
* keep "#" concatenations ([44e84b0](https://github.com/hsborges/bibtex-normalizer/commit/44e84b01b5615a61469ac3be0a9a80c9519ce9e4))
* keep [@string](https://github.com/string) references unbraced ([02577a1](https://github.com/hsborges/bibtex-normalizer/commit/02577a1bfc032c2a87a6eaeab2a728644a040000))
* keep delimiters on non-numeric month, year, volume and number ([8e40b37](https://github.com/hsborges/bibtex-normalizer/commit/8e40b37ccf0883d48385ed0470d2804085c80880))
* keep normalizing when the session storage is full ([24db14f](https://github.com/hsborges/bibtex-normalizer/commit/24db14f1ece3aa4a474bb10426ee54586f4851fe))
* keep settings after a reload ([afad08c](https://github.com/hsborges/bibtex-normalizer/commit/afad08c1c4b203e9c2c0639e69f85082b35f535a))
* keep spaces while typing preserved names ([83bb6fc](https://github.com/hsborges/bibtex-normalizer/commit/83bb6fc067f6d2fd73cf9a5ed93d84eac726d672))
* keep the closed settings panel from scrolling the page ([e3dd42e](https://github.com/hsborges/bibtex-normalizer/commit/e3dd42e57ecba792e79e23da63cb5939774ba290))
* keep the closed settings panel out of the tab order ([6ff4c47](https://github.com/hsborges/bibtex-normalizer/commit/6ff4c470a2776304aec5e71f37063d882863c929))
* keep the editor text after a reload ([89dba60](https://github.com/hsborges/bibtex-normalizer/commit/89dba600352997bea3add269b5ecc210a0fb8f67))
* keep the editor working when the tour cannot use storage ([05b575c](https://github.com/hsborges/bibtex-normalizer/commit/05b575c5f0e0fa91e203d20a129f3b4f90d14e98))
* label settings controls and set the page language ([e041a84](https://github.com/hsborges/bibtex-normalizer/commit/e041a845e7e29dfecc9dd16c792e0f89d03d4b41))
* locate the first field of entries without a key ([a6dbf3f](https://github.com/hsborges/bibtex-normalizer/commit/a6dbf3fa5e04abb7a417bd16159002fb9bf2592f))
* match preserved names as whole words ([77de26c](https://github.com/hsborges/bibtex-normalizer/commit/77de26c76b2e2c03224e7959c4d88228152d6076))
* normalize multi-line and parenthesised blocks ([14c52c5](https://github.com/hsborges/bibtex-normalizer/commit/14c52c5e3205e55229a19bac14e73d55efb16b45))
* protect names in unbraced numeric titles on the first run ([e36cf9d](https://github.com/hsborges/bibtex-normalizer/commit/e36cf9d082e3b4be7120622fb054ba7cb847f479))
* read the case of letter commands such as {\O} in author names ([994ac68](https://github.com/hsborges/bibtex-normalizer/commit/994ac686ff419dfba82852b3d14b55da6ecb9628))
* recognize [@conference](https://github.com/conference) entries ([7ea957f](https://github.com/hsborges/bibtex-normalizer/commit/7ea957f64e2f1b2f854cec9f6351c9793f3474f0))
* recognize common modern fields ([5ea434a](https://github.com/hsborges/bibtex-normalizer/commit/5ea434a4cd447b400642eaaeeb52ef19e545c388))
* remove only the selected field in the quick fix ([58df323](https://github.com/hsborges/bibtex-normalizer/commit/58df323f865c3c8f99431d52628ec32a890a088c))
* report empty required fields as missing ([0b1265e](https://github.com/hsborges/bibtex-normalizer/commit/0b1265ee6d1f608474559cf44796d3864ba76ce1))
* report the right column in syntax errors ([e8613c8](https://github.com/hsborges/bibtex-normalizer/commit/e8613c8a6166b0070508eb3f26a6553388c04b11))
* resize the editor with the window ([badf43e](https://github.com/hsborges/bibtex-normalizer/commit/badf43e81cb20c3ad860aa6c2b74f6c4c5740e3e))
* restore missing fields without double braces ([5bc0824](https://github.com/hsborges/bibtex-normalizer/commit/5bc082409b42d9ffa7053f01a84008174b424607))
* separate blocks on the same line with a blank line ([e7614b3](https://github.com/hsborges/bibtex-normalizer/commit/e7614b3ca8fce8decb781cae95c6b834acf12fa1))
* show keyboard focus on switches, checkboxes and settings inputs ([cedb9c6](https://github.com/hsborges/bibtex-normalizer/commit/cedb9c6ee52ffbc37a6be9cf9c03ab52c759c93d))
* tell the user where a syntax error is ([34fdd6e](https://github.com/hsborges/bibtex-normalizer/commit/34fdd6e25007bbb6bfabae018f1a604bdace88e3))
* trim the name of an unterminated field ([c50c595](https://github.com/hsborges/bibtex-normalizer/commit/c50c5959a28885ce30c79d4aef6b9792b860705a))
* underline the whole duplicated key ([ed2ba85](https://github.com/hsborges/bibtex-normalizer/commit/ed2ba857e2622d551cf16501bbffb07c04d36a39))
* validate consistently with global regular expressions ([e20073f](https://github.com/hsborges/bibtex-normalizer/commit/e20073f802f7d60d0d1d9205417ac1cfa0b7ef6c))

### [2.4.1](https://github.com/hsborges/bibtex-normalizer/compare/v2.4.0...v2.4.1) (2022-05-12)


### Features

* add link to github issues on footer ([232ca4c](https://github.com/hsborges/bibtex-normalizer/commit/232ca4c7dd03ae8d4098ccfefcb030d04b909467))

## [2.4.0](https://github.com/hsborges/bibtex-normalizer/compare/v2.3.1...v2.4.0) (2022-05-11)


### Features

* changes settings interface and add config profiles ([8de1537](https://github.com/hsborges/bibtex-normalizer/commit/8de153781ce6ff20b6748048f66c7072fe769cd7))

### [2.3.1](https://github.com/hsborges/bibtex-normalizer/compare/v2.3.0...v2.3.1) (2022-05-09)


### Bug Fixes

* fix issue reported in [#40](https://github.com/hsborges/bibtex-normalizer/issues/40) ([a6ced26](https://github.com/hsborges/bibtex-normalizer/commit/a6ced2651a0b2bd81ea9dc5eff30e9d1ed1dc5f1))

## [2.3.0](https://github.com/hsborges/bibtex-normalizer/compare/v2.2.0...v2.3.0) (2022-05-08)


### Features

* add information on the meaning of mandatory/optional fields ([e495778](https://github.com/hsborges/bibtex-normalizer/commit/e49577810e79d1d2562746988aecade258ede8db))
* hide restore button when settings is not modified ([e0b0bf7](https://github.com/hsborges/bibtex-normalizer/commit/e0b0bf77e4fd1fb184718d8512c86ccec2b7953d))

## [2.2.0](https://github.com/hsborges/bibtex-normalizer/compare/v2.1.4...v2.2.0) (2022-05-07)


### Features

* detect missing required fields ([90d30e6](https://github.com/hsborges/bibtex-normalizer/commit/90d30e6c1cde1c73ab14693b21268f6ca55f8aca))
* provide action recommendations and add more context information to diagnostic class ([357c2b4](https://github.com/hsborges/bibtex-normalizer/commit/357c2b416de35160ce96d5f581605c52599c3930))
* uses a simple entry cache to recovery removed fields when users modify the settings ([8ade99a](https://github.com/hsborges/bibtex-normalizer/commit/8ade99afd6a28c1ec299668e8dc10e4be8b95498))

### [2.1.4](https://github.com/hsborges/bibtex-normalizer/compare/v2.1.3...v2.1.4) (2022-05-06)

### [2.1.3](https://github.com/hsborges/bibtex-normalizer/compare/v2.1.2...v2.1.3) (2022-05-06)


### Bug Fixes

* do not override content on first access ([500020a](https://github.com/hsborges/bibtex-normalizer/commit/500020a2275f811a32762ae67ca631f71cea2962))

### [2.1.2](https://github.com/hsborges/bibtex-normalizer/compare/v2.1.1...v2.1.2) (2022-05-05)

### [2.1.1](https://github.com/hsborges/bibtex-normalizer/compare/v2.1.0...v2.1.1) (2022-05-05)

## 2.1.0 (2022-05-05)


### Features

* add a tour on editor page ([f7c3ea7](https://github.com/hsborges/bibtex-normalizer/commit/f7c3ea7c743bf2323a64081e843034fa9e2ced8d))
* add alternative ogp image ([2767edc](https://github.com/hsborges/bibtex-normalizer/commit/2767edc0eb8c27a12f3617fad92b6ded7952b283))
* add version to footer ([e1adb0f](https://github.com/hsborges/bibtex-normalizer/commit/e1adb0f2b9ffbb3cd5a8a90a43dccaf1d9a062ab))
* add viewport meta ([36b0fe1](https://github.com/hsborges/bibtex-normalizer/commit/36b0fe16a57d37e96e592ac4c004169e5d9811ea))
* adds social media metadata and add custom title to all pages ([26d15d8](https://github.com/hsborges/bibtex-normalizer/commit/26d15d81d887494e5ce23062aa8b2e893639be2a))
* disable button actions when no content is provided ([7971399](https://github.com/hsborges/bibtex-normalizer/commit/7971399367374655d5a2c93503421e1658976aad))
* improve components and site responsiveness ([be4f75c](https://github.com/hsborges/bibtex-normalizer/commit/be4f75c7d72f85fdb7ec41708d69cb1b445ccfde))
* improve error handling and responsiveness ([451b213](https://github.com/hsborges/bibtex-normalizer/commit/451b2136e442a380ab47ab3c6ca04fd9397811bd))
* reduce opacity on button when disabled ([3ee4bfb](https://github.com/hsborges/bibtex-normalizer/commit/3ee4bfb269770c830cb1dc4a9de0dfdd901655a9))
* send events form index page ([db6fd79](https://github.com/hsborges/bibtex-normalizer/commit/db6fd79e923297d976979257e647da84954508b7))
* sends events from editor page to google analytics ([6a4e17b](https://github.com/hsborges/bibtex-normalizer/commit/6a4e17b66348b7a883abf4ff639570b5ff506233))


### Bug Fixes

* download button ([24b86d3](https://github.com/hsborges/bibtex-normalizer/commit/24b86d39e0940690479134b09d32e45509d62bbe))
* fix index on mobile screens ([892f994](https://github.com/hsborges/bibtex-normalizer/commit/892f994525d68be74fa205cd7d29d9f4010ea9d1))
* fix max height on editor ([5d6f6d5](https://github.com/hsborges/bibtex-normalizer/commit/5d6f6d51361679cf1d6e5245f6f160e59d48d3fb))
* fix previous commit (google analytics) ([e51cc75](https://github.com/hsborges/bibtex-normalizer/commit/e51cc7518c53b835b2415a6c8e68188cb4d7df14))
* fix social card image url ([a129f78](https://github.com/hsborges/bibtex-normalizer/commit/a129f786d8d97046da27cf10c7fa3790c1570cec))
* fix url from images and favicon ([6d5d0c1](https://github.com/hsborges/bibtex-normalizer/commit/6d5d0c1dcc0532ac34be77fcee80b0b7fda953f1))
* **parser:** add string, preamble and comment as valid bibtex entries ([b9fb665](https://github.com/hsborges/bibtex-normalizer/commit/b9fb66549f04fab5c2ab0dc88e1d650f5762b17f))
* use full (github pages) path for og:image ([50cd2f1](https://github.com/hsborges/bibtex-normalizer/commit/50cd2f13099c8614f17800d462b93ff020f71677))
