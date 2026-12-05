# Changelog

## [0.22.0](https://github.com/nandohdc/bloodtrail/compare/v0.21.0...v0.22.0) (2026-12-05)


### Added

* **harness:** build copies, duplicates, conflicts and restarts probe ([#839](https://github.com/nandohdc/bloodtrail/issues/839)) ([e71716e](https://github.com/nandohdc/bloodtrail/commit/e71716ed75a27f67d9fbf9ec05cdce0f2f4dfa72))
* **harness:** build copies, duplicates, conflicts and restarts probe ([#839](https://github.com/nandohdc/bloodtrail/issues/839)) ([26cdbe3](https://github.com/nandohdc/bloodtrail/commit/26cdbe3a757ab96458b784d64b5e2281afb641c9))
* **harness:** build the Stage 2 chains probe for account-takeover reconstruction ([#840](https://github.com/nandohdc/bloodtrail/issues/840)) ([2aa872f](https://github.com/nandohdc/bloodtrail/commit/2aa872fd7bb0cb9539dad47338e7535851cda25a))
* **harness:** build the Stage 2 chains probe for account-takeover reconstruction ([#840](https://github.com/nandohdc/bloodtrail/issues/840)) ([ba7d2a2](https://github.com/nandohdc/bloodtrail/commit/ba7d2a2cba9687536899488e037d0246a72acb4e))
* **harness:** build the Stage 2 counts probe for per-source counts under faults ([#841](https://github.com/nandohdc/bloodtrail/issues/841)) ([cf3696a](https://github.com/nandohdc/bloodtrail/commit/cf3696a55a2dc6b3a5b35a101bf16a3782a9de8d))
* **harness:** build the Stage 2 counts probe for per-source counts under faults ([#841](https://github.com/nandohdc/bloodtrail/issues/841)) ([693f900](https://github.com/nandohdc/bloodtrail/commit/693f900a1bf0cacc3c534014bec0c4b8011810a3))
* **harness:** build the Stage 2 outbox probe for host-outbox relaying ([#842](https://github.com/nandohdc/bloodtrail/issues/842)) ([1214dfe](https://github.com/nandohdc/bloodtrail/commit/1214dfe808ad861b5336698062d8e08f1e1f211d))
* **harness:** build the Stage 2 outbox probe for host-outbox relaying ([#842](https://github.com/nandohdc/bloodtrail/issues/842)) ([9e6a65e](https://github.com/nandohdc/bloodtrail/commit/9e6a65e15d1007503615cf23b4bbc29f14824d43))
* **sdk-node:** state response classification over exchange outcomes ([#750](https://github.com/nandohdc/bloodtrail/issues/750)) ([8709415](https://github.com/nandohdc/bloodtrail/commit/8709415a14c656752d519fe745cd68ef337471cd))
* **sdk-node:** state response classification over exchange outcomes ([#750](https://github.com/nandohdc/bloodtrail/issues/750)) ([c14862b](https://github.com/nandohdc/bloodtrail/commit/c14862ba46352494c33a193d158f1bdd70bbf897))
* US-003 - Add a planted-defect control for a receiver that skips SDK validation ([95bf406](https://github.com/nandohdc/bloodtrail/commit/95bf406980d06a5da8eb0fca4b184352b658e943))


### Fixed

* **ci:** terminate harness test workers on timeout ([#877](https://github.com/nandohdc/bloodtrail/issues/877)) ([ae6e304](https://github.com/nandohdc/bloodtrail/commit/ae6e3048b9921122298c57bdbaf023d5cc52a1c8))
* **deps:** upgrade fast-uri to 3.1.9 in the sdk-core lockfile ([a5c35fd](https://github.com/nandohdc/bloodtrail/commit/a5c35fd76bf8599f62fe14430121277917e104a1))
* **deps:** upgrade fast-uri to 3.1.9 in the sdk-core lockfile ([e706f7c](https://github.com/nandohdc/bloodtrail/commit/e706f7c93094245124f21e51f1f6c66e8cf6cdc6))
* **governance:** classify the contract-reuse record as a planning artifact ([#943](https://github.com/nandohdc/bloodtrail/issues/943)) ([64c20ac](https://github.com/nandohdc/bloodtrail/commit/64c20ac854f745d2189f338e4fdebf3fe3c54b02))
* **governance:** derive R10 assessment ordering from Git history ([#943](https://github.com/nandohdc/bloodtrail/issues/943)) ([a0af595](https://github.com/nandohdc/bloodtrail/commit/a0af595819f02c8cd8df9ef48af56b2b0b6a1d6e))
* **governance:** derive R10 assessment ordering from Git history ([#943](https://github.com/nandohdc/bloodtrail/issues/943)) ([e869290](https://github.com/nandohdc/bloodtrail/commit/e8692904706ef6e438f9b3f41ddeb53b5e98160e))
* **governance:** keep every recorded-ordering diagnostic and derive each anchor once ([#943](https://github.com/nandohdc/bloodtrail/issues/943)) ([e80c986](https://github.com/nandohdc/bloodtrail/commit/e80c986c5d9b055e0f01c4423051f7512fc1c6d5))
* **governance:** reject work-item IDs in commit subjects ([#743](https://github.com/nandohdc/bloodtrail/issues/743)) ([11c291c](https://github.com/nandohdc/bloodtrail/commit/11c291cf5be47298f8d25979d58a61e043757d1a))
* **governance:** reject work-item IDs in commit subjects ([#743](https://github.com/nandohdc/bloodtrail/issues/743)) ([6e75e80](https://github.com/nandohdc/bloodtrail/commit/6e75e807900410359c1a85c9616a09bf16fcddb6))
* **harness:** amend the Stage 2 run cap to 16 and enforce G46's slots ([#833](https://github.com/nandohdc/bloodtrail/issues/833)) ([efdf42a](https://github.com/nandohdc/bloodtrail/commit/efdf42a7348d08e475c2aa83277b2fbd6b124a63))
* **harness:** declare holds property on copiesControls ([#902](https://github.com/nandohdc/bloodtrail/issues/902)) ([ac6c551](https://github.com/nandohdc/bloodtrail/commit/ac6c5516cca96ea3f70cd054541415160598a9d7))
* **harness:** declare holds property on copiesControls ([#902](https://github.com/nandohdc/bloodtrail/issues/902)) ([6885d6a](https://github.com/nandohdc/bloodtrail/commit/6885d6a01d81d853f120e90fa440a4cd3bb1cc0c))
* **harness:** preserve storage and closure evidence ([#889](https://github.com/nandohdc/bloodtrail/issues/889), [#891](https://github.com/nandohdc/bloodtrail/issues/891)) ([cf7596c](https://github.com/nandohdc/bloodtrail/commit/cf7596cbe437a45355b8f9dae0dec1217fbb1a1a))
* **harness:** preserve storage and role-closure evidence ([#889](https://github.com/nandohdc/bloodtrail/issues/889), [#891](https://github.com/nandohdc/bloodtrail/issues/891)) ([117152e](https://github.com/nandohdc/bloodtrail/commit/117152e8a622eb3316957654c7d56bd14b4f06c5))
* **harness:** raise the Stage 2 RUN_LIMIT to 16 and enforce G46's slots ([#833](https://github.com/nandohdc/bloodtrail/issues/833)) ([f21346d](https://github.com/nandohdc/bloodtrail/commit/f21346ddc873f11579ce5d7245e084e9d48c3636))
* **harness:** rebuild the copies probe under copies.v2.json with a session rehearsal ([#905](https://github.com/nandohdc/bloodtrail/issues/905)) ([707b1dc](https://github.com/nandohdc/bloodtrail/commit/707b1dc9abc67fb8b58d5564d5727dbbbda74f00))
* **harness:** rebuild the copies probe under copies.v2.json with a session rehearsal ([#905](https://github.com/nandohdc/bloodtrail/issues/905)) ([446cff1](https://github.com/nandohdc/bloodtrail/commit/446cff1739696faf7e90bddccbddba6c312a8534))
* **harness:** record Codex driver for remaining Stage 2 slots ([#833](https://github.com/nandohdc/bloodtrail/issues/833)) ([3360e7f](https://github.com/nandohdc/bloodtrail/commit/3360e7fbcb28ebc9850667b9beae12108dae653e))
* **harness:** record Codex driver for remaining Stage 2 slots ([#833](https://github.com/nandohdc/bloodtrail/issues/833)) ([ca7da5b](https://github.com/nandohdc/bloodtrail/commit/ca7da5bd300a95dc6fc4cf5ab74e3947f213d086))
* **harness:** remove unused OBSERVERS import in copies-evaluate.test.mjs ([#839](https://github.com/nandohdc/bloodtrail/issues/839)) ([2b7cee1](https://github.com/nandohdc/bloodtrail/commit/2b7cee1c7bf419e285d1bc9976cc6525006a204e))
* **harness:** retain S2 evidence when deadline halt fails ([#891](https://github.com/nandohdc/bloodtrail/issues/891)) ([307c97f](https://github.com/nandohdc/bloodtrail/commit/307c97fe1c01826abd062789f14386c2a449622e))
* **harness:** simplify defect classifier and compute holds via checks ([#902](https://github.com/nandohdc/bloodtrail/issues/902)) ([f62deaa](https://github.com/nandohdc/bloodtrail/commit/f62deaa1bce6afc76f78d201bc5bbef9040231f6))
* **harness:** split shutdown drain and report reserve budgets ([#890](https://github.com/nandohdc/bloodtrail/issues/890), [#838](https://github.com/nandohdc/bloodtrail/issues/838)) ([9b3b91e](https://github.com/nandohdc/bloodtrail/commit/9b3b91e54c1966b6da2c885c39eb80d5bce67192))
* **harness:** split shutdown drain and report reserve budgets ([#890](https://github.com/nandohdc/bloodtrail/issues/890), [#838](https://github.com/nandohdc/bloodtrail/issues/838)) ([cc5cf15](https://github.com/nandohdc/bloodtrail/commit/cc5cf15cf06f1cf1d918d2bf786c0f50b99b0001))
* **openspec:** classify an assessment's generator source as a planning artifact ([#943](https://github.com/nandohdc/bloodtrail/issues/943)) ([3f88b28](https://github.com/nandohdc/bloodtrail/commit/3f88b288b59b12b78c581dec04132d99e2a38324))
* **openspec:** classify an assessment's generator source as a planning artifact ([#943](https://github.com/nandohdc/bloodtrail/issues/943)) ([5698637](https://github.com/nandohdc/bloodtrail/commit/5698637d4cdb57291249e403220044c0c2706b41))
* **release:** neutralize closing keywords in release PRs and changelogs ([#744](https://github.com/nandohdc/bloodtrail/issues/744)) ([2c7e349](https://github.com/nandohdc/bloodtrail/commit/2c7e349e5eafb1ae8009d51b7bae39b5e6f038b3))
* **release:** neutralize closing keywords in release PRs and changelogs ([#744](https://github.com/nandohdc/bloodtrail/issues/744)) ([3247a49](https://github.com/nandohdc/bloodtrail/commit/3247a495b72a119f7ee2b632da0468b30e7aacc9))
* **sdk-core:** align the SDK core with the catalog's tenant and failed-authentication rules ([#861](https://github.com/nandohdc/bloodtrail/issues/861), [#862](https://github.com/nandohdc/bloodtrail/issues/862)) ([91afc83](https://github.com/nandohdc/bloodtrail/commit/91afc83fbfe2e5524c36f107997d2beedbbf28e7))
* **sdk-core:** contain injected-provider faults at every result boundary ([#811](https://github.com/nandohdc/bloodtrail/issues/811)) ([2660984](https://github.com/nandohdc/bloodtrail/commit/2660984bbf1a956b8246c4d2cd874f53c0c31a43))
* **sdk-core:** contain injected-provider faults at every result boundary ([#811](https://github.com/nandohdc/bloodtrail/issues/811)) ([4bbcb0c](https://github.com/nandohdc/bloodtrail/commit/4bbcb0c0aafc67e8cb5cb89b373f73f212ecf167))
* **sdk-core:** ensure collision-resistant default identifiers across processes ([#796](https://github.com/nandohdc/bloodtrail/issues/796)) ([02ce833](https://github.com/nandohdc/bloodtrail/commit/02ce833c4e02f83441d086ed47aed1306d4217cc))
* **sdk-core:** fail closed on unreadable identifier capabilities ([#796](https://github.com/nandohdc/bloodtrail/issues/796)) ([6df9bea](https://github.com/nandohdc/bloodtrail/commit/6df9bea16ee4478c42d2d40f9f257ded6c579587))
* **sdk-core:** generate fail-closed cryptographic default identifiers ([#796](https://github.com/nandohdc/bloodtrail/issues/796)) ([07be007](https://github.com/nandohdc/bloodtrail/commit/07be0074471c611fc55705a50fe5acb21a32598b))
* **sdk-core:** refuse every target but the credential on failed authentication ([#862](https://github.com/nandohdc/bloodtrail/issues/862)) ([0358348](https://github.com/nandohdc/bloodtrail/commit/03583487ddf0189f20163cf2c396ed96f90014fb))
* **sdk-core:** refuse handle-less non-success on transaction-bound events ([#797](https://github.com/nandohdc/bloodtrail/issues/797)) ([d4dbd83](https://github.com/nandohdc/bloodtrail/commit/d4dbd8342f88f0a0beed3266d7601a0b25b46aa8))
* **sdk-core:** refuse handle-less non-success on transaction-bound events ([#797](https://github.com/nandohdc/bloodtrail/issues/797)) ([783196a](https://github.com/nandohdc/bloodtrail/commit/783196a0ea7c02a072b5bb1150d4ee1983f3f4bb))
* **sdk-core:** refuse outcomes that contradict commit evidence ([#812](https://github.com/nandohdc/bloodtrail/issues/812)) ([0936e74](https://github.com/nandohdc/bloodtrail/commit/0936e745744c3a2d2b5204b98a7e2d9d7977b1a6))
* **sdk-core:** refuse outcomes that contradict commit evidence ([#812](https://github.com/nandohdc/bloodtrail/issues/812)) ([164ad69](https://github.com/nandohdc/bloodtrail/commit/164ad691382483361826931b79b7ea01fe7374f9))
* **sdk-core:** restore F07 anchors and narrow schema verdict codes ([#811](https://github.com/nandohdc/bloodtrail/issues/811)) ([c15a63b](https://github.com/nandohdc/bloodtrail/commit/c15a63b14ac104177e8515b3aee1e7c7e8ed5a74))
* **sdk-core:** validate instance events only with the configured schema runtime ([#816](https://github.com/nandohdc/bloodtrail/issues/816)) ([d9896d6](https://github.com/nandohdc/bloodtrail/commit/d9896d6645f8e10280f7dab9941734c12ab335e6))
* **sdk-core:** validate instance events only with the configured schema runtime ([#816](https://github.com/nandohdc/bloodtrail/issues/816)) ([60f358d](https://github.com/nandohdc/bloodtrail/commit/60f358deedb345b5349aa7edb05faf62954787ad))
* **sdk-node:** always type-check the answer key and keep it out of the kit in any form ([#710](https://github.com/nandohdc/bloodtrail/issues/710)) ([690297b](https://github.com/nandohdc/bloodtrail/commit/690297ba2359c04f1391f682fd92624da7e384f7))
* **sdk-node:** always type-check the answer key and keep it out of the kit in any form ([#710](https://github.com/nandohdc/bloodtrail/issues/710)) ([355cdc3](https://github.com/nandohdc/bloodtrail/commit/355cdc3d2f6766b04ac98fea394cee9387de7d44))
* **sdk-node:** check every document fence and run every runnable block ([#711](https://github.com/nandohdc/bloodtrail/issues/711)) ([e4fe1b8](https://github.com/nandohdc/bloodtrail/commit/e4fe1b8bdd30ac626dc8749f25d6c253bf1e1d5a))
* **sdk-node:** check every document fence and run every runnable block ([#711](https://github.com/nandohdc/bloodtrail/issues/711)) ([1a20480](https://github.com/nandohdc/bloodtrail/commit/1a20480f0d47d680ccda758ba1b34820baf1f873))
* **sdk-node:** claim only what transaction-critical delivery checks ([#859](https://github.com/nandohdc/bloodtrail/issues/859), [#860](https://github.com/nandohdc/bloodtrail/issues/860)) ([7fbddd5](https://github.com/nandohdc/bloodtrail/commit/7fbddd565629f2cff69045f8487d5ee50484501c))
* **sdk-node:** claim only what transaction-critical delivery checks ([#859](https://github.com/nandohdc/bloodtrail/issues/859), [#860](https://github.com/nandohdc/bloodtrail/issues/860)) ([b885b2c](https://github.com/nandohdc/bloodtrail/commit/b885b2c38225f4f3b8524a489d5ece11d56cb8c5))
* **sdk-node:** claim transaction-critical durability only from one checked snapshot ([#913](https://github.com/nandohdc/bloodtrail/issues/913)) ([a163946](https://github.com/nandohdc/bloodtrail/commit/a1639465e240e9496fd55cfbc65bb06d7eed78f2))
* **sdk-node:** claim transaction-critical durability only from one checked snapshot ([#913](https://github.com/nandohdc/bloodtrail/issues/913)) ([ae29cbe](https://github.com/nandohdc/bloodtrail/commit/ae29cbeef4106dc65fb78abbf9b2899150add2a7))
* **sdk-node:** count every delivery shutdown admission exactly once ([#957](https://github.com/nandohdc/bloodtrail/issues/957), [#958](https://github.com/nandohdc/bloodtrail/issues/958)) ([f8cc4d0](https://github.com/nandohdc/bloodtrail/commit/f8cc4d0b0c5063634632eb12e0ce4224a0af17dd))
* **sdk-node:** count every delivery shutdown admission exactly once ([#957](https://github.com/nandohdc/bloodtrail/issues/957), [#958](https://github.com/nandohdc/bloodtrail/issues/958)) ([27dff5c](https://github.com/nandohdc/bloodtrail/commit/27dff5c9c3bd692a601067047e883bd386f8e038))
* **sdk-node:** fail an installation that reports a shipped kit setting as unknown or ignored ([#714](https://github.com/nandohdc/bloodtrail/issues/714)) ([69250e2](https://github.com/nandohdc/bloodtrail/commit/69250e2deaf05e6c7f2881a994b46ff3016cead2))
* **sdk-node:** fail an installation that reports a shipped kit setting as unknown or ignored ([#714](https://github.com/nandohdc/bloodtrail/issues/714)) ([7814a8b](https://github.com/nandohdc/bloodtrail/commit/7814a8be8d025e2a937322193256fcae0291304f))
* **sdk-node:** let the kit build create the destination's missing parents ([#757](https://github.com/nandohdc/bloodtrail/issues/757)) ([0fc1efd](https://github.com/nandohdc/bloodtrail/commit/0fc1efdc2de9514bb2d6ae741dc5da003235343a))
* **sdk-node:** let the kit build create the destination's missing parents ([#757](https://github.com/nandohdc/bloodtrail/issues/757)) ([1fc3684](https://github.com/nandohdc/bloodtrail/commit/1fc3684588cd98c2ebe5667594b7183e76a7a536))
* **sdk-node:** make the example receiver authenticate and route strictly ([#709](https://github.com/nandohdc/bloodtrail/issues/709)) ([2a2dab2](https://github.com/nandohdc/bloodtrail/commit/2a2dab2ad16a7cc73f39650baf8ce1b9072eaea7))
* **sdk-node:** make the example receiver authenticate and route strictly ([#709](https://github.com/nandohdc/bloodtrail/issues/709)) ([dafbafd](https://github.com/nandohdc/bloodtrail/commit/dafbafd5829959c7e69b540c54c2e3303692077c))
* **sdk-node:** name the deduplication capacity refusal at the example receiver ([#798](https://github.com/nandohdc/bloodtrail/issues/798)) ([958e7eb](https://github.com/nandohdc/bloodtrail/commit/958e7ebb4b162d1a1423140b510bf1037cb6e1df))
* **sdk-node:** name the deduplication capacity refusal at the example receiver ([#798](https://github.com/nandohdc/bloodtrail/issues/798)) ([bcd94fa](https://github.com/nandohdc/bloodtrail/commit/bcd94fa73aec8d9a6d990308397774aaa07110db))
* **sdk-node:** pin refusal order and the deduplication key for transaction-critical delivery ([#913](https://github.com/nandohdc/bloodtrail/issues/913)) ([b98537c](https://github.com/nandohdc/bloodtrail/commit/b98537c73f2933a331b89b3d50a13983b70ff212))
* **sdk-node:** prove the example receiver admits only SDK-valid events ([#708](https://github.com/nandohdc/bloodtrail/issues/708)) ([2d37255](https://github.com/nandohdc/bloodtrail/commit/2d37255447d8b465d5f1c85bbe37abf72de94d67))
* **sdk-node:** prove the example receiver admits only SDK-valid events ([#708](https://github.com/nandohdc/bloodtrail/issues/708)) ([5089413](https://github.com/nandohdc/bloodtrail/commit/50894136b9403182003833de1b949461af8a7343))
* **sdk-node:** refuse an oversized transaction-critical occurrence before the commit ([#945](https://github.com/nandohdc/bloodtrail/issues/945)) ([156ee64](https://github.com/nandohdc/bloodtrail/commit/156ee64ac6b11cdd0ba5ad17df91f0956e86538f))
* **sdk-node:** refuse an oversized transaction-critical occurrence before the commit ([#945](https://github.com/nandohdc/bloodtrail/issues/945)) ([366e458](https://github.com/nandohdc/bloodtrail/commit/366e458ce0f993aee82d7178cdd1bb40cef4abc5))
* **sdk-node:** refuse to build over an existing kit destination or archive ([#760](https://github.com/nandohdc/bloodtrail/issues/760)) ([5d72459](https://github.com/nandohdc/bloodtrail/commit/5d724596517f35585127cfcea749c2b952ce2e38))
* **sdk-node:** refuse to build over an existing kit destination or archive ([#760](https://github.com/nandohdc/bloodtrail/issues/760)) ([1878790](https://github.com/nandohdc/bloodtrail/commit/187879079d7d225807d13e73d7e8435e988a737b))
* **sdk-node:** report a response-body read error as a transport failure ([#716](https://github.com/nandohdc/bloodtrail/issues/716)) ([b947e86](https://github.com/nandohdc/bloodtrail/commit/b947e86f5075825460227aa67e411127a25da650))
* **sdk-node:** report a response-body read error as a transport failure ([#716](https://github.com/nandohdc/bloodtrail/issues/716)) ([28c8c65](https://github.com/nandohdc/bloodtrail/commit/28c8c65e185cf37784239e372e3adb0b1f4fd27c))
* **sdk-node:** report qualified durability for partially_committed and compensated occurrences ([#869](https://github.com/nandohdc/bloodtrail/issues/869)) ([7f37d50](https://github.com/nandohdc/bloodtrail/commit/7f37d50278a7024f8ffdf85954a2948e4d14a325))
* **sdk-node:** report qualified durability for partially_committed and compensated occurrences ([#869](https://github.com/nandohdc/bloodtrail/issues/869)) ([d1a875e](https://github.com/nandohdc/bloodtrail/commit/d1a875e9a0b4017bc6339036d3d3c15c2e3d97a7))
* **sdk-node:** require a planned marker wherever a kit document names a planned feature ([#713](https://github.com/nandohdc/bloodtrail/issues/713)) ([d4302dc](https://github.com/nandohdc/bloodtrail/commit/d4302dcdb7897e8b4e14acb3d2d4d1ff14f722d7))
* **sdk-node:** require a planned marker wherever a kit document names a planned feature ([#713](https://github.com/nandohdc/bloodtrail/issues/713)) ([d846a7c](https://github.com/nandohdc/bloodtrail/commit/d846a7cb857893a7178ad15eabc39cd4c3525e20))
* **sdk-node:** require a valid npm dependency tree for the evaluation kit ([#769](https://github.com/nandohdc/bloodtrail/issues/769)) ([5443aca](https://github.com/nandohdc/bloodtrail/commit/5443acad4ee7452df2786cdeb88cb5eeedeb60dc))
* **sdk-node:** require a valid npm dependency tree for the evaluation kit ([#769](https://github.com/nandohdc/bloodtrail/issues/769)) ([3101191](https://github.com/nandohdc/bloodtrail/commit/3101191416e1f8e5dea534123a6df91e87a63fd0))
* **sdk-node:** require synthetic hosts, addresses and environments in the kit ([#715](https://github.com/nandohdc/bloodtrail/issues/715)) ([28a5b29](https://github.com/nandohdc/bloodtrail/commit/28a5b29d4e8a7f30843d182af479baa15599da5a))
* **sdk-node:** require synthetic hosts, addresses and environments in the kit ([#715](https://github.com/nandohdc/bloodtrail/issues/715)) ([ac0b6de](https://github.com/nandohdc/bloodtrail/commit/ac0b6dedc9f62cd4a5b35dbe0abe79c2101f0e2b))
* **sdk-node:** resolve every callee and identifier-shaped document span ([#712](https://github.com/nandohdc/bloodtrail/issues/712)) ([2709ee2](https://github.com/nandohdc/bloodtrail/commit/2709ee2b28a320bf96236a4b63ed3ab340ede948))
* **sdk-node:** resolve every callee and identifier-shaped document span ([#712](https://github.com/nandohdc/bloodtrail/issues/712)) ([63b8044](https://github.com/nandohdc/bloodtrail/commit/63b80444b5dc77b5574b87fde58bd7008081d8c1))
* **sdk-node:** resolve the shutdown report after the submit() it counted last ([#957](https://github.com/nandohdc/bloodtrail/issues/957), [#958](https://github.com/nandohdc/bloodtrail/issues/958)) ([7bf0bf1](https://github.com/nandohdc/bloodtrail/commit/7bf0bf105107ffea9ad25f007215423752981233))
* **sdk-node:** stop git auto-maintenance in the kit gate's disposable clone ([#734](https://github.com/nandohdc/bloodtrail/issues/734)) ([32fbd97](https://github.com/nandohdc/bloodtrail/commit/32fbd979d1729304c8fc5c08980ac13689f6145c))
* **sdk-node:** stop git auto-maintenance in the kit gate's disposable clone ([#734](https://github.com/nandohdc/bloodtrail/issues/734)) ([9e72b03](https://github.com/nandohdc/bloodtrail/commit/9e72b03307aec8695f204ab7946336fa85873fd0))


### Documentation

* add the fraud-evidence consumer profile and glossary ([#806](https://github.com/nandohdc/bloodtrail/issues/806)) ([217d44c](https://github.com/nandohdc/bloodtrail/commit/217d44c36147f56eab52c7b856a402decfa9dd1d))
* add the fraud-evidence consumer profile and glossary ([#806](https://github.com/nandohdc/bloodtrail/issues/806)) ([0f85390](https://github.com/nandohdc/bloodtrail/commit/0f85390de99fc482ed7e42d95e55d2a14fcbcc84)), closes [#795](https://github.com/nandohdc/bloodtrail/issues/795)
* **adr:** point ADR 0014 at the archived Stage P results ([#808](https://github.com/nandohdc/bloodtrail/issues/808)) ([79fa127](https://github.com/nandohdc/bloodtrail/commit/79fa1270318513f5d17d06ea0508c8ef327f6b32))
* **adr:** point ADR 0014 at the archived Stage P results ([#808](https://github.com/nandohdc/bloodtrail/issues/808)) ([5dd3d5a](https://github.com/nandohdc/bloodtrail/commit/5dd3d5a51f78f1a43fac5e1162c4adb0d09a0084)), closes [#805](https://github.com/nandohdc/bloodtrail/issues/805)
* **adr:** point ADR 0015 at the archived Stage 2 harness ([#846](https://github.com/nandohdc/bloodtrail/issues/846)) ([9f2ab64](https://github.com/nandohdc/bloodtrail/commit/9f2ab64826d1d3d2d28ef4e2e7da3152941c6f48))
* **adr:** point ADR 0015 at the archived Stage 2 harness ([#846](https://github.com/nandohdc/bloodtrail/issues/846)) ([2032ed0](https://github.com/nandohdc/bloodtrail/commit/2032ed055216074bade05ce922f8ae8d2110e453)), closes [#843](https://github.com/nandohdc/bloodtrail/issues/843)
* **adr:** record the Stage 2 verdict as ADR 0015 ([#843](https://github.com/nandohdc/bloodtrail/issues/843)) ([f0ea30b](https://github.com/nandohdc/bloodtrail/commit/f0ea30b2a9fce80c76e00ef55f32a7d293d694e5))
* **adr:** record the Stage 2 verdict as ADR 0015 ([#843](https://github.com/nandohdc/bloodtrail/issues/843)) ([bbfb935](https://github.com/nandohdc/bloodtrail/commit/bbfb9351dd0564a71bf171013a9b202e16c33e9e))
* **adr:** record the Stage P verdict as ADR 0014 ([#805](https://github.com/nandohdc/bloodtrail/issues/805)) ([25cefb3](https://github.com/nandohdc/bloodtrail/commit/25cefb3da0365b2647bffbe11e556d164d0a89df))
* **adr:** record the Stage P verdict as ADR 0014 ([#805](https://github.com/nandohdc/bloodtrail/issues/805)) ([c20dd5c](https://github.com/nandohdc/bloodtrail/commit/c20dd5c60dffbba7ba8b23a5d040c89a58209163)), closes [#795](https://github.com/nandohdc/bloodtrail/issues/795)
* **fraud-evidence:** add the Stage 2 delivery terms to the glossary ([#835](https://github.com/nandohdc/bloodtrail/issues/835)) ([f2c6c50](https://github.com/nandohdc/bloodtrail/commit/f2c6c509389138fafe00a993d919209b6ff0d29d))
* **fraud-evidence:** rewrite the delivery guarantees from Stage 2 measurements ([#844](https://github.com/nandohdc/bloodtrail/issues/844)) ([b2cdf12](https://github.com/nandohdc/bloodtrail/commit/b2cdf12025c2727e568fd047071ea83a257549ec))
* **fraud-evidence:** rewrite the delivery guarantees from Stage 2 measurements ([#844](https://github.com/nandohdc/bloodtrail/issues/844)) ([37cb53f](https://github.com/nandohdc/bloodtrail/commit/37cb53f416cb7ff1b3f09e74f738e0e276da51da)), closes [#833](https://github.com/nandohdc/bloodtrail/issues/833)
* **harness:** disclose the limits of Stage 2 copies run 7 evidence ([#839](https://github.com/nandohdc/bloodtrail/issues/839)) ([5feff15](https://github.com/nandohdc/bloodtrail/commit/5feff1564a5540c07f175cbff38698e3aab1e118))
* **harness:** record Stage 2 chains probe run 8 results and ledger ([#840](https://github.com/nandohdc/bloodtrail/issues/840)) ([7ca3db8](https://github.com/nandohdc/bloodtrail/commit/7ca3db88bba27f9140bff0d491b25e8058fdf3b5))
* **harness:** record Stage 2 chains probe run 8 results and ledger ([#840](https://github.com/nandohdc/bloodtrail/issues/840)) ([1c36525](https://github.com/nandohdc/bloodtrail/commit/1c36525a33c0bc76e93eb525c1c51634ab291e2e))
* **harness:** record Stage 2 copies probe run 5 delivery evidence ([#839](https://github.com/nandohdc/bloodtrail/issues/839), [#902](https://github.com/nandohdc/bloodtrail/issues/902)) ([f84b4e8](https://github.com/nandohdc/bloodtrail/commit/f84b4e8a76b8088d3415c22794a1fdcef7b92d27))
* **harness:** record Stage 2 copies probe run 5 delivery evidence ([#839](https://github.com/nandohdc/bloodtrail/issues/839), [#902](https://github.com/nandohdc/bloodtrail/issues/902)) ([ceca85c](https://github.com/nandohdc/bloodtrail/commit/ceca85c8c08e63e8906bf483df65cc554b313553))
* **harness:** record Stage 2 copies probe run 6 results and ledger ([#839](https://github.com/nandohdc/bloodtrail/issues/839)) ([a2cdbc1](https://github.com/nandohdc/bloodtrail/commit/a2cdbc120eabaf95479bc83e8afbd3aff50ed9f2))
* **harness:** record Stage 2 copies probe run 6 results and ledger ([#839](https://github.com/nandohdc/bloodtrail/issues/839)) ([e7ea57a](https://github.com/nandohdc/bloodtrail/commit/e7ea57ae60b5e060561d6dc564af61a68cdeaede))
* **harness:** record Stage 2 copies probe run 7 results and ledger ([#839](https://github.com/nandohdc/bloodtrail/issues/839)) ([4a8507a](https://github.com/nandohdc/bloodtrail/commit/4a8507ac1f793dad298344991e5c8ca791720474))
* **harness:** record Stage 2 copies probe run 7 results and ledger ([#839](https://github.com/nandohdc/bloodtrail/issues/839)) ([16c48de](https://github.com/nandohdc/bloodtrail/commit/16c48de332242ed65cb91f2131ef34b4c1ea1e18))
* **harness:** record Stage 2 counts run 10 results and ledger ([#841](https://github.com/nandohdc/bloodtrail/issues/841)) ([ce5eb06](https://github.com/nandohdc/bloodtrail/commit/ce5eb068bd20f1dc9d3aace5ef895defb3bb15c1))
* **harness:** record Stage 2 counts run 10 results and ledger ([#841](https://github.com/nandohdc/bloodtrail/issues/841)) ([61ef9f0](https://github.com/nandohdc/bloodtrail/commit/61ef9f05a80fbe4fd19f8638a739657ce5f1ba32))
* **harness:** record Stage 2 counts run 11 results and ledger ([#841](https://github.com/nandohdc/bloodtrail/issues/841)) ([afb5edd](https://github.com/nandohdc/bloodtrail/commit/afb5edd50e2f092c4bcdab26c17e33172bd4ad7a))
* **harness:** record Stage 2 counts run 11 results and ledger ([#841](https://github.com/nandohdc/bloodtrail/issues/841)) ([595d732](https://github.com/nandohdc/bloodtrail/commit/595d7324a23c5f5f74b762baa2bd08e24bf48fe6))
* **harness:** record Stage 2 counts run 12 results, spread and ledger ([#841](https://github.com/nandohdc/bloodtrail/issues/841)) ([479faa4](https://github.com/nandohdc/bloodtrail/commit/479faa4777ecbb20cd8c894b977be7570373f9ba))
* **harness:** record Stage 2 counts run 12 results, spread and ledger ([#841](https://github.com/nandohdc/bloodtrail/issues/841)) ([fa319fb](https://github.com/nandohdc/bloodtrail/commit/fa319fbf20db81b97dcd445f4c258b10aa6657f4))
* **harness:** record Stage 2 load probe run 4 delivery evidence ([#838](https://github.com/nandohdc/bloodtrail/issues/838)) ([b83f20a](https://github.com/nandohdc/bloodtrail/commit/b83f20a1b7ce44fe9012503539dc3a9b29b1dc28))
* **harness:** record Stage 2 load probe run 4 delivery evidence ([#838](https://github.com/nandohdc/bloodtrail/issues/838)) ([83c80e0](https://github.com/nandohdc/bloodtrail/commit/83c80e0f429834f09ea2c81047d1c84511a47e03))
* **harness:** record Stage 2 outbox run 9 results and ledger ([#842](https://github.com/nandohdc/bloodtrail/issues/842)) ([20534d6](https://github.com/nandohdc/bloodtrail/commit/20534d6f4387ac049edcc3dff63ee8f43884d455))
* **harness:** record Stage 2 outbox run 9 results and ledger ([#842](https://github.com/nandohdc/bloodtrail/issues/842)) ([468f7a0](https://github.com/nandohdc/bloodtrail/commit/468f7a0e97fa5345a149ff25686ef2b34dd49302))
* **harness:** record the H-06 disposition for the outbox probe ([#842](https://github.com/nandohdc/bloodtrail/issues/842)) ([09abe64](https://github.com/nandohdc/bloodtrail/commit/09abe6485395a78859a05b2df898cb135d72b829))
* **harness:** record the H-06 disposition for the outbox probe ([#842](https://github.com/nandohdc/bloodtrail/issues/842)) ([109dacf](https://github.com/nandohdc/bloodtrail/commit/109dacfdc57532a5c9f1ebc6734b689788a9e895))
* **openspec:** add design pattern assessment for [#869](https://github.com/nandohdc/bloodtrail/issues/869) ([3a8338f](https://github.com/nandohdc/bloodtrail/commit/3a8338f39e4a0969dea450924d74cf83f2ba1384))
* **openspec:** add the Stage 2 load harness and expectations ([#838](https://github.com/nandohdc/bloodtrail/issues/838)) ([5036333](https://github.com/nandohdc/bloodtrail/commit/5036333a36c9a035b59c2e6f2ae9f26b18c8070b))
* **openspec:** add the Stage 2 load harness and expectations ([#838](https://github.com/nandohdc/bloodtrail/issues/838)) ([c3d03d7](https://github.com/nandohdc/bloodtrail/commit/c3d03d75f99cc424ccc100b37e81be7f42e2a55a)), closes [#795](https://github.com/nandohdc/bloodtrail/issues/795)
* **openspec:** add the Stage 2 outages harness and expectations ([#837](https://github.com/nandohdc/bloodtrail/issues/837)) ([b8be355](https://github.com/nandohdc/bloodtrail/commit/b8be355261a2ba05a6888aaa6e5070c3fb046e5f))
* **openspec:** add the Stage 2 outages harness and expectations ([#837](https://github.com/nandohdc/bloodtrail/issues/837)) ([c23b983](https://github.com/nandohdc/bloodtrail/commit/c23b98388f8b3e33159d2ca0d350e63587481047)), closes [#795](https://github.com/nandohdc/bloodtrail/issues/795)
* **openspec:** add the Stage 2 tracer harness and expectations ([#836](https://github.com/nandohdc/bloodtrail/issues/836)) ([04c6a5f](https://github.com/nandohdc/bloodtrail/commit/04c6a5fbc1d3d5e8fab3cd191bc4e427892115f7))
* **openspec:** add the Stage 2 tracer harness and expectations ([#836](https://github.com/nandohdc/bloodtrail/issues/836)) ([693c18d](https://github.com/nandohdc/bloodtrail/commit/693c18d671e4cfdc685c0b95930bb4be1eaf63c9))
* **openspec:** add the Stage P P-attr harness and expectations ([#802](https://github.com/nandohdc/bloodtrail/issues/802)) ([03d9df4](https://github.com/nandohdc/bloodtrail/commit/03d9df47675b611f051ae0938f0eef1f8b4cbe78))
* **openspec:** add the Stage P P-attr harness and expectations ([#802](https://github.com/nandohdc/bloodtrail/issues/802)) ([810d9f7](https://github.com/nandohdc/bloodtrail/commit/810d9f70e9055f8722e0bc9fa6563606ecacfc8c)), closes [#795](https://github.com/nandohdc/bloodtrail/issues/795)
* **openspec:** add the Stage P P-D harness and expectations ([#801](https://github.com/nandohdc/bloodtrail/issues/801)) ([09847df](https://github.com/nandohdc/bloodtrail/commit/09847df832a0691152db290920c151152780ac33))
* **openspec:** add the Stage P P-D harness and expectations ([#801](https://github.com/nandohdc/bloodtrail/issues/801)) ([e3b1eb5](https://github.com/nandohdc/bloodtrail/commit/e3b1eb5e7c92ed187735095ccefd3368a436b3d7)), closes [#795](https://github.com/nandohdc/bloodtrail/issues/795)
* **openspec:** add the Stage P P-E harness and expectations ([#803](https://github.com/nandohdc/bloodtrail/issues/803)) ([9afdcb5](https://github.com/nandohdc/bloodtrail/commit/9afdcb53bd8f73e5753bbd8daecb0f2f3ab63b03))
* **openspec:** add the Stage P P-E harness and expectations ([#803](https://github.com/nandohdc/bloodtrail/issues/803)) ([7f011cb](https://github.com/nandohdc/bloodtrail/commit/7f011cba50666d9fb99ac47a091b03d57671c815)), closes [#795](https://github.com/nandohdc/bloodtrail/issues/795)
* **openspec:** add the Stage P P-map harness and expectations ([#804](https://github.com/nandohdc/bloodtrail/issues/804)) ([82dcacc](https://github.com/nandohdc/bloodtrail/commit/82dcaccc3f63b965f51815ae95e404ee4547853c))
* **openspec:** add the Stage P P-map harness and expectations ([#804](https://github.com/nandohdc/bloodtrail/issues/804)) ([33b0527](https://github.com/nandohdc/bloodtrail/commit/33b0527b1e5c8f3c6dfc862c093210f7982b0233))
* **openspec:** add the Stage P tracer and P-ids evidence ([#800](https://github.com/nandohdc/bloodtrail/issues/800)) ([ec192a5](https://github.com/nandohdc/bloodtrail/commit/ec192a5977e079089cb76b3595631dcb7d62aca3))
* **openspec:** add the Stage P tracer harness and P-ids expectations ([#800](https://github.com/nandohdc/bloodtrail/issues/800)) ([ddafaea](https://github.com/nandohdc/bloodtrail/commit/ddafaead2d484d1c87d51a40c45672cd0c0efeb5)), closes [#795](https://github.com/nandohdc/bloodtrail/issues/795)
* **openspec:** address P0 post-merge review findings for live PoC change ([#973](https://github.com/nandohdc/bloodtrail/issues/973)) ([b38cb65](https://github.com/nandohdc/bloodtrail/commit/b38cb65e5c2361ff6f410f043010ffc619fc5dfc))
* **openspec:** address P0 post-merge review findings for live PoC change ([#973](https://github.com/nandohdc/bloodtrail/issues/973)) ([2a48b72](https://github.com/nandohdc/bloodtrail/commit/2a48b724847fd296e783404c6493543551d86cc7))
* **openspec:** address PR [#1006](https://github.com/nandohdc/bloodtrail/issues/1006) round-1 review findings ([#973](https://github.com/nandohdc/bloodtrail/issues/973)) ([f5e7b03](https://github.com/nandohdc/bloodtrail/commit/f5e7b03fcab21e91b033970159fb670a927b012c))
* **openspec:** amend live PoC plan (D12–D16) and record D12/D15 authorization ([#973](https://github.com/nandohdc/bloodtrail/issues/973)) ([7439a56](https://github.com/nandohdc/bloodtrail/commit/7439a56d42a95093aee1a95093072279c10993d0))
* **openspec:** amend the live PoC change before implementation ([#973](https://github.com/nandohdc/bloodtrail/issues/973)) ([0dd2e5f](https://github.com/nandohdc/bloodtrail/commit/0dd2e5f950c634b41bb22f865c28268cf55a3366))
* **openspec:** amend the Stage 2 run cap to 16 and bind its slots ([#833](https://github.com/nandohdc/bloodtrail/issues/833)) ([4c5fe90](https://github.com/nandohdc/bloodtrail/commit/4c5fe90dd70cc9fb9bf56fa970ccc9e3cbb45516))
* **openspec:** amend the Stage P run environment ([#795](https://github.com/nandohdc/bloodtrail/issues/795)) ([3ca8bb2](https://github.com/nandohdc/bloodtrail/commit/3ca8bb2a1c48a3bbc4c2bc6ea7370383bc46a390))
* **openspec:** archive add-sonar-analysis-toggle ([#963](https://github.com/nandohdc/bloodtrail/issues/963)) ([f66576c](https://github.com/nandohdc/bloodtrail/commit/f66576cc155514a6628ac62a97784eb0814a7feb))
* **openspec:** archive add-sonar-analysis-toggle ([#963](https://github.com/nandohdc/bloodtrail/issues/963)) ([5c75b71](https://github.com/nandohdc/bloodtrail/commit/5c75b713a0d8908191df4816a9fddf223c8da674))
* **openspec:** archive align-sdk-core-with-catalog-rules ([#861](https://github.com/nandohdc/bloodtrail/issues/861), [#862](https://github.com/nandohdc/bloodtrail/issues/862)) ([3b4db5f](https://github.com/nandohdc/bloodtrail/commit/3b4db5fa12509b6399987647f34b4bb5590697d0))
* **openspec:** archive align-sdk-core-with-catalog-rules ([#861](https://github.com/nandohdc/bloodtrail/issues/861), [#862](https://github.com/nandohdc/bloodtrail/issues/862)) ([65ce188](https://github.com/nandohdc/bloodtrail/commit/65ce1880dd47b323887ebf49c39f0fca7f084290))
* **openspec:** archive clarify-quickstart-first-accepted-event ([#756](https://github.com/nandohdc/bloodtrail/issues/756)) ([a9ca5ef](https://github.com/nandohdc/bloodtrail/commit/a9ca5ef2abf2ed1420927a8e575ed299dd521db6))
* **openspec:** archive clarify-quickstart-first-accepted-event ([#756](https://github.com/nandohdc/bloodtrail/issues/756)) ([2002ff7](https://github.com/nandohdc/bloodtrail/commit/2002ff7598bf873f7507c9649fffacdfb2ce2e06))
* **openspec:** archive classify-assessment-source-as-planning-artifact ([#943](https://github.com/nandohdc/bloodtrail/issues/943)) ([114cc41](https://github.com/nandohdc/bloodtrail/commit/114cc411f290386dc631fb08b86da5f4eafd1159))
* **openspec:** archive classify-assessment-source-as-planning-artifact ([#943](https://github.com/nandohdc/bloodtrail/issues/943)) ([ecad929](https://github.com/nandohdc/bloodtrail/commit/ecad9293a5d4de76bb98b0dcec3baa1b863c6af6))
* **openspec:** archive closes-no-issue ([#754](https://github.com/nandohdc/bloodtrail/issues/754)) ([f282706](https://github.com/nandohdc/bloodtrail/commit/f2827060538da5f05b18da7095086af9c98638e7))
* **openspec:** archive closes-no-issue ([#754](https://github.com/nandohdc/bloodtrail/issues/754)) ([5b280c3](https://github.com/nandohdc/bloodtrail/commit/5b280c3162062606baec282bb694d876b5dad24c))
* **openspec:** archive correct-quickstart-failed-login ([#765](https://github.com/nandohdc/bloodtrail/issues/765)) ([fb70f37](https://github.com/nandohdc/bloodtrail/commit/fb70f37204980a3723461f25ac7cf45e8d6d2518))
* **openspec:** archive correct-quickstart-failed-login ([#765](https://github.com/nandohdc/bloodtrail/issues/765)) ([81e7c32](https://github.com/nandohdc/bloodtrail/commit/81e7c3233a9bc395fd6f7ed362112a753b39fe65))
* **openspec:** archive correct-sdk-core-adr-change-pointers ([#832](https://github.com/nandohdc/bloodtrail/issues/832)) ([101d083](https://github.com/nandohdc/bloodtrail/commit/101d083636044fe86cc019d1f1228f7feb021e39))
* **openspec:** archive correct-sdk-core-adr-change-pointers ([#832](https://github.com/nandohdc/bloodtrail/issues/832)) ([97b3824](https://github.com/nandohdc/bloodtrail/commit/97b3824762368edfb0137d3275a4c37c93d30638))
* **openspec:** archive correct-transaction-critical-commit-state-claims ([#913](https://github.com/nandohdc/bloodtrail/issues/913)) ([69fb045](https://github.com/nandohdc/bloodtrail/commit/69fb0457bea8de1fcd13042691b267090fd003d6))
* **openspec:** archive correct-transaction-critical-commit-state-claims ([#913](https://github.com/nandohdc/bloodtrail/issues/913)) ([41bb0da](https://github.com/nandohdc/bloodtrail/commit/41bb0daacc2a67e21424bea800f436889059bf2c))
* **openspec:** archive correct-transaction-critical-delivery-claims ([#859](https://github.com/nandohdc/bloodtrail/issues/859), [#860](https://github.com/nandohdc/bloodtrail/issues/860)) ([1550629](https://github.com/nandohdc/bloodtrail/commit/1550629a2e3184ddcbdd929dc21f747c05328a88))
* **openspec:** archive correct-transaction-critical-delivery-claims ([#859](https://github.com/nandohdc/bloodtrail/issues/859), [#860](https://github.com/nandohdc/bloodtrail/issues/860)) ([333205c](https://github.com/nandohdc/bloodtrail/commit/333205cb56b3f51595c9c747cf07ef04f70ff9bd))
* **openspec:** archive correct-transaction-critical-partial-and-compensated-claims ([#869](https://github.com/nandohdc/bloodtrail/issues/869)) ([9057183](https://github.com/nandohdc/bloodtrail/commit/90571836a7ff6e173d8691ab2645c4bb625eb9b4))
* **openspec:** archive correct-transaction-critical-partial-and-compensated-claims ([#869](https://github.com/nandohdc/bloodtrail/issues/869)) ([a4d4562](https://github.com/nandohdc/bloodtrail/commit/a4d45629f749c63ff558b689f7feaea1619d1726))
* **openspec:** archive create-kit-destination-parents ([#757](https://github.com/nandohdc/bloodtrail/issues/757)) ([2349960](https://github.com/nandohdc/bloodtrail/commit/2349960fd0d5fe6e6d6dfba567b84c52c7ed79c1))
* **openspec:** archive create-kit-destination-parents ([#757](https://github.com/nandohdc/bloodtrail/issues/757)) ([4dddb5b](https://github.com/nandohdc/bloodtrail/commit/4dddb5b04781d2008282036cd79b22c705891e76))
* **openspec:** archive derive-assessment-ordering-from-history ([#943](https://github.com/nandohdc/bloodtrail/issues/943), [#974](https://github.com/nandohdc/bloodtrail/issues/974)) ([691aa69](https://github.com/nandohdc/bloodtrail/commit/691aa69d88798f3a673d5e640b7ecb4b39dd930f))
* **openspec:** archive derive-assessment-ordering-from-history ([#943](https://github.com/nandohdc/bloodtrail/issues/943), [#974](https://github.com/nandohdc/bloodtrail/issues/974)) ([6b87196](https://github.com/nandohdc/bloodtrail/commit/6b8719666a56bd72183e7e6b6fac9bb64d61e77c))
* **openspec:** archive document-delivery-shutdown-report-timing ([#932](https://github.com/nandohdc/bloodtrail/issues/932)) ([4650bb1](https://github.com/nandohdc/bloodtrail/commit/4650bb18a4f46c5c7d75a4f02549636308c6e0cf))
* **openspec:** archive document-delivery-shutdown-report-timing ([#932](https://github.com/nandohdc/bloodtrail/issues/932)) ([dba39af](https://github.com/nandohdc/bloodtrail/commit/dba39af21191e265dbc6b4bbf3b763dbb64df144))
* **openspec:** archive document-own-service-kit-install ([#766](https://github.com/nandohdc/bloodtrail/issues/766)) ([a4c78ff](https://github.com/nandohdc/bloodtrail/commit/a4c78ff7ee93d76982e6ae212dc9963ad0a081f5))
* **openspec:** archive document-own-service-kit-install ([#766](https://github.com/nandohdc/bloodtrail/issues/766)) ([968b5ed](https://github.com/nandohdc/bloodtrail/commit/968b5ed7c1e86a9eb177b042d5d9711aad68f970))
* **openspec:** archive document-transaction-critical-redelivery ([#870](https://github.com/nandohdc/bloodtrail/issues/870)) ([1a365e7](https://github.com/nandohdc/bloodtrail/commit/1a365e7c5fe463b39f41468bb7ab20705a33cfe2))
* **openspec:** archive document-transaction-critical-redelivery ([#870](https://github.com/nandohdc/bloodtrail/issues/870)) ([ab13648](https://github.com/nandohdc/bloodtrail/commit/ab13648c97ba4c54273038fc61fbc0197803889a))
* **openspec:** archive exchange-outcome-classification ([#755](https://github.com/nandohdc/bloodtrail/issues/755)) ([e011a71](https://github.com/nandohdc/bloodtrail/commit/e011a710b008fad981fe3804812a425daadc1032))
* **openspec:** archive exchange-outcome-classification ([#755](https://github.com/nandohdc/bloodtrail/issues/755)) ([90933b5](https://github.com/nandohdc/bloodtrail/commit/90933b584f548c69c06fba06c9ad7c72240c5398))
* **openspec:** archive fix-contract-dependabot-ci ([#990](https://github.com/nandohdc/bloodtrail/issues/990)) ([791b323](https://github.com/nandohdc/bloodtrail/commit/791b3237210d745f19af0e1fdf74be6e96ab5a9a))
* **openspec:** archive fix-core-configured-schema-runtime ([#816](https://github.com/nandohdc/bloodtrail/issues/816)) ([6252e55](https://github.com/nandohdc/bloodtrail/commit/6252e55abe49d760d61fc8b01a34e413783713d5))
* **openspec:** archive fix-core-configured-schema-runtime ([#816](https://github.com/nandohdc/bloodtrail/issues/816)) ([a4c52b1](https://github.com/nandohdc/bloodtrail/commit/a4c52b1e35e79f50c100bcd24beb0d2a31813c44))
* **openspec:** archive fix-core-default-identifiers-uniqueness ([#796](https://github.com/nandohdc/bloodtrail/issues/796)) ([7beb88f](https://github.com/nandohdc/bloodtrail/commit/7beb88f0275ab4004a77a08b4f0a1941dc227bbe))
* **openspec:** archive fix-core-outcome-commit-consistency ([#812](https://github.com/nandohdc/bloodtrail/issues/812)) ([01999a4](https://github.com/nandohdc/bloodtrail/commit/01999a4b5a85f95e0e5db1e4a9eeeec788dc831a))
* **openspec:** archive fix-core-outcome-commit-consistency ([#812](https://github.com/nandohdc/bloodtrail/issues/812)) ([4e44f2a](https://github.com/nandohdc/bloodtrail/commit/4e44f2a20cacb875ecbdd4a65beceb9acf4df0b7))
* **openspec:** archive fix-core-provider-fault-containment ([#811](https://github.com/nandohdc/bloodtrail/issues/811)) ([1e83496](https://github.com/nandohdc/bloodtrail/commit/1e83496f3797412dfd7fad6557497bc71f465b13))
* **openspec:** archive fix-core-provider-fault-containment ([#811](https://github.com/nandohdc/bloodtrail/issues/811)) ([50f08dc](https://github.com/nandohdc/bloodtrail/commit/50f08dc0abd7c511d31dbf916e4edf5525c4d85f))
* **openspec:** archive fix-core-transaction-bound-commit-state ([#797](https://github.com/nandohdc/bloodtrail/issues/797)) ([482ea45](https://github.com/nandohdc/bloodtrail/commit/482ea4520dff19fcf5de402c7bf0000e9fcc5adc))
* **openspec:** archive fix-delivery-shutdown-accounting-invariant ([#957](https://github.com/nandohdc/bloodtrail/issues/957), [#958](https://github.com/nandohdc/bloodtrail/issues/958)) ([9acf995](https://github.com/nandohdc/bloodtrail/commit/9acf99507dfa936179714e250b62a4f413ff6acc))
* **openspec:** archive fix-delivery-shutdown-accounting-invariant ([#957](https://github.com/nandohdc/bloodtrail/issues/957), [#958](https://github.com/nandohdc/bloodtrail/issues/958)) ([5f20cec](https://github.com/nandohdc/bloodtrail/commit/5f20cec3f8ab94006f38cd544eb9b8570fb9d0ba))
* **openspec:** archive fix-kit-receiver-capacity-status ([#798](https://github.com/nandohdc/bloodtrail/issues/798)) ([611cc59](https://github.com/nandohdc/bloodtrail/commit/611cc591c16e3aee04a1da14cb1bdecf719b904c))
* **openspec:** archive fix-kit-receiver-capacity-status ([#798](https://github.com/nandohdc/bloodtrail/issues/798)) ([0e3e629](https://github.com/nandohdc/bloodtrail/commit/0e3e6295ae222e22d54f6e7c33c9f801f9d8aa8e))
* **openspec:** archive isolate-governance-fixtures-from-git-maintenance ([#775](https://github.com/nandohdc/bloodtrail/issues/775)) ([5368abe](https://github.com/nandohdc/bloodtrail/commit/5368abed9a4a971ce049cb3f90df335c0caa0dc7))
* **openspec:** archive isolate-governance-fixtures-from-git-maintenance ([#775](https://github.com/nandohdc/bloodtrail/issues/775)) ([9cdbcff](https://github.com/nandohdc/bloodtrail/commit/9cdbcffc9f30eb8549148b3cc3b5e0f4753a4465))
* **openspec:** archive isolate-kit-clone-from-git-maintenance ([#734](https://github.com/nandohdc/bloodtrail/issues/734)) ([c4d26c9](https://github.com/nandohdc/bloodtrail/commit/c4d26c9b126271d725304415aecd8b7faebcc3d4))
* **openspec:** archive isolate-kit-clone-from-git-maintenance ([#734](https://github.com/nandohdc/bloodtrail/issues/734)) ([5568ff3](https://github.com/nandohdc/bloodtrail/commit/5568ff3919e129ab8041e873827fc1c949b60146))
* **openspec:** archive isolate-normative-precedence-fixtures-from-git-maintenance ([#780](https://github.com/nandohdc/bloodtrail/issues/780)) ([af36bc0](https://github.com/nandohdc/bloodtrail/commit/af36bc0078170b29dfde385ac07a7a43095fb76b))
* **openspec:** archive isolate-normative-precedence-fixtures-from-git-maintenance ([#780](https://github.com/nandohdc/bloodtrail/issues/780)) ([1dabc90](https://github.com/nandohdc/bloodtrail/commit/1dabc9005bfc934d312751a54d195955d88396dc))
* **openspec:** archive isolate-verification-clones-from-git-maintenance ([#772](https://github.com/nandohdc/bloodtrail/issues/772)) ([c145e4a](https://github.com/nandohdc/bloodtrail/commit/c145e4a011a172c04f8d390835b7e3b0935756ed))
* **openspec:** archive isolate-verification-clones-from-git-maintenance ([#772](https://github.com/nandohdc/bloodtrail/issues/772)) ([8e2aba4](https://github.com/nandohdc/bloodtrail/commit/8e2aba43c6996594f3baeb80d383565299a6e830))
* **openspec:** archive refuse-existing-kit-output ([#760](https://github.com/nandohdc/bloodtrail/issues/760)) ([5f3e0d9](https://github.com/nandohdc/bloodtrail/commit/5f3e0d9a4d204eecb3eb0eabdef542c0adf0b3dc))
* **openspec:** archive refuse-existing-kit-output ([#760](https://github.com/nandohdc/bloodtrail/issues/760)) ([43314bb](https://github.com/nandohdc/bloodtrail/commit/43314bbaf8913a7c7e28855c4504437e7242701c))
* **openspec:** archive refuse-oversized-transaction-critical-occurrence ([#945](https://github.com/nandohdc/bloodtrail/issues/945)) ([b3573b1](https://github.com/nandohdc/bloodtrail/commit/b3573b15f732c48768f16a824ea68ed3a57e36fc))
* **openspec:** archive refuse-oversized-transaction-critical-occurrence ([#945](https://github.com/nandohdc/bloodtrail/issues/945)) ([f2c2390](https://github.com/nandohdc/bloodtrail/commit/f2c2390ae3c902722515eee4c1d0935cd6dfe97c))
* **openspec:** archive require-valid-kit-npm-tree ([#769](https://github.com/nandohdc/bloodtrail/issues/769)) ([218f1fa](https://github.com/nandohdc/bloodtrail/commit/218f1fadaa75ecd51058b1c2a83c63877925f995))
* **openspec:** archive require-valid-kit-npm-tree ([#769](https://github.com/nandohdc/bloodtrail/issues/769)) ([0890671](https://github.com/nandohdc/bloodtrail/commit/089067120c0f31464a3636f21c0fce30ded50c01))
* **openspec:** archive run-active-harness-self-tests-in-ci ([#877](https://github.com/nandohdc/bloodtrail/issues/877)) ([7eede0e](https://github.com/nandohdc/bloodtrail/commit/7eede0ef772d7571dcaa973435caee7bac0d70b5))
* **openspec:** archive run-active-harness-self-tests-in-ci ([#877](https://github.com/nandohdc/bloodtrail/issues/877)) ([867a8d7](https://github.com/nandohdc/bloodtrail/commit/867a8d7922cc783d0e71dc59ff79dfb515593ed3))
* **openspec:** archive the [#796](https://github.com/nandohdc/bloodtrail/issues/796) and [#797](https://github.com/nandohdc/bloodtrail/issues/797) changes ([6ee6f57](https://github.com/nandohdc/bloodtrail/commit/6ee6f57037466ac80fd0b9b181f6e881cde62520))
* **openspec:** archive three landed dependency changes ([#990](https://github.com/nandohdc/bloodtrail/issues/990)) ([bdd4c47](https://github.com/nandohdc/bloodtrail/commit/bdd4c479ac1216038c02fcad27a138166691ebef))
* **openspec:** archive upgrade-contract-fast-uri-3-1-9 ([#990](https://github.com/nandohdc/bloodtrail/issues/990)) ([cad1b4a](https://github.com/nandohdc/bloodtrail/commit/cad1b4ac24982a3d220fef41c275d08069b16e64))
* **openspec:** archive upgrade-fast-uri-3-1-9 ([#990](https://github.com/nandohdc/bloodtrail/issues/990)) ([55e8e63](https://github.com/nandohdc/bloodtrail/commit/55e8e63d37ed08cd8dc46e077b38372944658ba0))
* **openspec:** archive verify-fraud-evidence-delivery ([#846](https://github.com/nandohdc/bloodtrail/issues/846)) ([f093502](https://github.com/nandohdc/bloodtrail/commit/f093502575c3d4a0794ec5f13cbe1892f812657d))
* **openspec:** archive verify-fraud-evidence-delivery ([#846](https://github.com/nandohdc/bloodtrail/issues/846)) ([6953854](https://github.com/nandohdc/bloodtrail/commit/6953854dcedc4da006651c1b251549814e691d13)), closes [#833](https://github.com/nandohdc/bloodtrail/issues/833)
* **openspec:** archive verify-fraud-evidence-sufficiency ([#808](https://github.com/nandohdc/bloodtrail/issues/808)) ([814f21b](https://github.com/nandohdc/bloodtrail/commit/814f21b4506f3d661c84a43f49ad7d9cf6cedd8c))
* **openspec:** archive verify-fraud-evidence-sufficiency ([#808](https://github.com/nandohdc/bloodtrail/issues/808)) ([c70df8a](https://github.com/nandohdc/bloodtrail/commit/c70df8a79913099a66e9eb44451b547870914142)), closes [#795](https://github.com/nandohdc/bloodtrail/issues/795)
* **openspec:** archive work-item-key ([#752](https://github.com/nandohdc/bloodtrail/issues/752)) ([dd64598](https://github.com/nandohdc/bloodtrail/commit/dd645980c98e6cd1140b94eee4c78abdbee6d17d))
* **openspec:** archive work-item-key ([#752](https://github.com/nandohdc/bloodtrail/issues/752)) ([9354cfd](https://github.com/nandohdc/bloodtrail/commit/9354cfddc592c2bda29fef0d30171830bf9936a9))
* **openspec:** assess contract Dependabot CI repair ([#888](https://github.com/nandohdc/bloodtrail/issues/888)) ([18a3635](https://github.com/nandohdc/bloodtrail/commit/18a363584c2f17cd104548329080fff04efd30c1))
* **openspec:** assess contract fast-uri refresh ([#893](https://github.com/nandohdc/bloodtrail/issues/893)) ([e33dc4d](https://github.com/nandohdc/bloodtrail/commit/e33dc4dd6b81edb6d232806f860b3dc088947227))
* **openspec:** assess post-run harness corrections ([#889](https://github.com/nandohdc/bloodtrail/issues/889), [#891](https://github.com/nandohdc/bloodtrail/issues/891)) ([c1f0944](https://github.com/nandohdc/bloodtrail/commit/c1f094401b57c15de612760e5e19aeb0c720a947))
* **openspec:** close CodeScene gate follow-up evidence ([#796](https://github.com/nandohdc/bloodtrail/issues/796)) ([10c818c](https://github.com/nandohdc/bloodtrail/commit/10c818c63abf588f4dd429d0764738cc31173ea1))
* **openspec:** close configured schema runtime evidence ([#816](https://github.com/nandohdc/bloodtrail/issues/816)) ([f0b2acf](https://github.com/nandohdc/bloodtrail/commit/f0b2acfc9bbf968d1249c4d9650d8fdf93af5973))
* **openspec:** close default identifier follow-up evidence ([#796](https://github.com/nandohdc/bloodtrail/issues/796)) ([e52e6e1](https://github.com/nandohdc/bloodtrail/commit/e52e6e14d55e793d3c86cda937edf067abc21920))
* **openspec:** close identifier verification evidence ([#796](https://github.com/nandohdc/bloodtrail/issues/796)) ([f1b99e7](https://github.com/nandohdc/bloodtrail/commit/f1b99e77819e7c6445f511411f634611598f3163))
* **openspec:** close kit receiver capacity evidence ([#798](https://github.com/nandohdc/bloodtrail/issues/798)) ([089d094](https://github.com/nandohdc/bloodtrail/commit/089d09463138c0e3b0b51560a6883f947b86ebc0))
* **openspec:** close outcome and commit-state evidence ([#812](https://github.com/nandohdc/bloodtrail/issues/812)) ([41be046](https://github.com/nandohdc/bloodtrail/commit/41be04611556586b2178dd6fd09c42f093e92c3c))
* **openspec:** close provider-fault containment evidence ([#811](https://github.com/nandohdc/bloodtrail/issues/811)) ([2e9628c](https://github.com/nandohdc/bloodtrail/commit/2e9628c9cc542e77ea1d01e7f47fb23ee681c637))
* **openspec:** close provider-fault review follow-up evidence ([#811](https://github.com/nandohdc/bloodtrail/issues/811)) ([4dce644](https://github.com/nandohdc/bloodtrail/commit/4dce6442c74da182acea531bc319174c19a522f0))
* **openspec:** close provider-fault review polish evidence ([#811](https://github.com/nandohdc/bloodtrail/issues/811)) ([2402bdc](https://github.com/nandohdc/bloodtrail/commit/2402bdc1f5a7bb140c3a447790d60ce8078c8c40))
* **openspec:** close review follow-up evidence ([#796](https://github.com/nandohdc/bloodtrail/issues/796)) ([673571f](https://github.com/nandohdc/bloodtrail/commit/673571f9692a07004cf033ce3f3036672676c8ff))
* **openspec:** close transaction-bound commit-state evidence ([#797](https://github.com/nandohdc/bloodtrail/issues/797)) ([e7b9ddb](https://github.com/nandohdc/bloodtrail/commit/e7b9ddbde2c0887ca7770685fae8b60175eae30f))
* **openspec:** close transaction-bound review follow-up evidence ([#797](https://github.com/nandohdc/bloodtrail/issues/797)) ([0971b38](https://github.com/nandohdc/bloodtrail/commit/0971b38d3842b707673693606cc96498c854f76f))
* **openspec:** correct archive fold provenance ([#877](https://github.com/nandohdc/bloodtrail/issues/877)) ([c52b003](https://github.com/nandohdc/bloodtrail/commit/c52b0033791049b32c7f8ea78ecd119e54467f79))
* **openspec:** correct prerequisite review identities ([#877](https://github.com/nandohdc/bloodtrail/issues/877)) ([e20fa30](https://github.com/nandohdc/bloodtrail/commit/e20fa306707e853ba174af146ce7f6e04ee0d15e))
* **openspec:** disclose final review sequencing gap ([#877](https://github.com/nandohdc/bloodtrail/issues/877)) ([bbea1d1](https://github.com/nandohdc/bloodtrail/commit/bbea1d1acb534ca66a63729810bb2ee44962f79a))
* **openspec:** disclose the review's ordering limits ([#943](https://github.com/nandohdc/bloodtrail/issues/943), [#974](https://github.com/nandohdc/bloodtrail/issues/974)) ([9886887](https://github.com/nandohdc/bloodtrail/commit/98868879118c8cc916422f86c202a9720bec950b))
* **openspec:** distinguish load failures from skipped cases ([#838](https://github.com/nandohdc/bloodtrail/issues/838)) ([65f2bf4](https://github.com/nandohdc/bloodtrail/commit/65f2bf4fa32f70c708325c1434d3dde1ea9b59c9))
* **openspec:** fold align-sdk-core-with-catalog-rules into the canonical spec ([#861](https://github.com/nandohdc/bloodtrail/issues/861), [#862](https://github.com/nandohdc/bloodtrail/issues/862)) ([b748c45](https://github.com/nandohdc/bloodtrail/commit/b748c4561721e9d0789125348f04037e78c90bf2))
* **openspec:** fold align-sdk-core-with-catalog-rules into the canonical spec ([#861](https://github.com/nandohdc/bloodtrail/issues/861), [#862](https://github.com/nandohdc/bloodtrail/issues/862)) ([8edba6f](https://github.com/nandohdc/bloodtrail/commit/8edba6fcad246edc141680e563cae8988cb31199))
* **openspec:** fold closes-no-issue deltas into release capability ([#751](https://github.com/nandohdc/bloodtrail/issues/751)) ([8db126b](https://github.com/nandohdc/bloodtrail/commit/8db126b74951f999e52407b84c66532d932406cf))
* **openspec:** fold closes-no-issue deltas into release capability ([#751](https://github.com/nandohdc/bloodtrail/issues/751)) ([fec0f03](https://github.com/nandohdc/bloodtrail/commit/fec0f03d39928af071f8b2fd736f850dee9e2c9d))
* **openspec:** fold correct-transaction-critical-commit-state-claims into the canonical spec ([#913](https://github.com/nandohdc/bloodtrail/issues/913)) ([38cd28c](https://github.com/nandohdc/bloodtrail/commit/38cd28c76222e555cdbbf700b951763bcc9834c5))
* **openspec:** fold correct-transaction-critical-commit-state-claims into the canonical spec ([#913](https://github.com/nandohdc/bloodtrail/issues/913)) ([2df84f5](https://github.com/nandohdc/bloodtrail/commit/2df84f5415d8f544a1314b90b892f88ec332b4ee))
* **openspec:** fold correct-transaction-critical-delivery-claims into the canonical specs ([#859](https://github.com/nandohdc/bloodtrail/issues/859), [#860](https://github.com/nandohdc/bloodtrail/issues/860)) ([fbb4189](https://github.com/nandohdc/bloodtrail/commit/fbb4189e14b0a696d7b88edf40ce8ddeb69b838b))
* **openspec:** fold correct-transaction-critical-delivery-claims into the canonical specs ([#859](https://github.com/nandohdc/bloodtrail/issues/859), [#860](https://github.com/nandohdc/bloodtrail/issues/860)) ([7f20c14](https://github.com/nandohdc/bloodtrail/commit/7f20c14d467260cc8915ee21557a02ef641822d6))
* **openspec:** fold correct-transaction-critical-partial-and-compensated-claims into canonical spec ([#869](https://github.com/nandohdc/bloodtrail/issues/869)) ([0a2088d](https://github.com/nandohdc/bloodtrail/commit/0a2088dc44f1c61fd11884502229de8d12ac4b12))
* **openspec:** fold correct-transaction-critical-partial-and-compensated-claims into canonical spec ([#869](https://github.com/nandohdc/bloodtrail/issues/869)) ([3ab3434](https://github.com/nandohdc/bloodtrail/commit/3ab34343124c69cf6ffeb1a4bcd91f72acc46e78))
* **openspec:** fold derive-assessment-ordering-from-history into the canonical spec ([#943](https://github.com/nandohdc/bloodtrail/issues/943), [#974](https://github.com/nandohdc/bloodtrail/issues/974)) ([a6f48e0](https://github.com/nandohdc/bloodtrail/commit/a6f48e0f3549d8a0d17c155a466664f69e287e9d))
* **openspec:** fold derive-assessment-ordering-from-history into the canonical spec ([#943](https://github.com/nandohdc/bloodtrail/issues/943), [#974](https://github.com/nandohdc/bloodtrail/issues/974)) ([80194d0](https://github.com/nandohdc/bloodtrail/commit/80194d02b495d638f5740517ff88cd993c657e96))
* **openspec:** fold document-delivery-shutdown-report-timing into the canonical spec ([#932](https://github.com/nandohdc/bloodtrail/issues/932)) ([1ef08f0](https://github.com/nandohdc/bloodtrail/commit/1ef08f03fd8ea7dbaefc1b25d14f46edde631232))
* **openspec:** fold document-delivery-shutdown-report-timing into the canonical spec ([#932](https://github.com/nandohdc/bloodtrail/issues/932)) ([8b1a946](https://github.com/nandohdc/bloodtrail/commit/8b1a946e6f474e9d6af574fe1a3a80efc0461347))
* **openspec:** fold document-own-service-kit-install into the canonical Node binding spec ([#766](https://github.com/nandohdc/bloodtrail/issues/766)) ([0f6dc37](https://github.com/nandohdc/bloodtrail/commit/0f6dc379809620adc47106bd34a4e0e63a982867))
* **openspec:** fold document-transaction-critical-redelivery into canonical specs ([#870](https://github.com/nandohdc/bloodtrail/issues/870)) ([65bbd63](https://github.com/nandohdc/bloodtrail/commit/65bbd631d8ed200f243643af2ea7a9850b282030))
* **openspec:** fold document-transaction-critical-redelivery into canonical specs ([#870](https://github.com/nandohdc/bloodtrail/issues/870)) ([fbba145](https://github.com/nandohdc/bloodtrail/commit/fbba14513589b1945a5328064828f2d889563c8c))
* **openspec:** fold exchange-outcome-classification deltas into Node capability ([#753](https://github.com/nandohdc/bloodtrail/issues/753)) ([e1c5971](https://github.com/nandohdc/bloodtrail/commit/e1c5971d2ea904a03bcb4ad2bd15446e7c94dd61))
* **openspec:** fold exchange-outcome-classification deltas into Node capability ([#753](https://github.com/nandohdc/bloodtrail/issues/753)) ([7ddd34c](https://github.com/nandohdc/bloodtrail/commit/7ddd34c9cd1b2e6205bfaf12709bb6e827fc5bfc))
* **openspec:** fold fix-core-configured-schema-runtime into the canonical SDK spec ([#816](https://github.com/nandohdc/bloodtrail/issues/816)) ([8ce870a](https://github.com/nandohdc/bloodtrail/commit/8ce870ad58ca412d2e89c8bfc821fcc238e40247))
* **openspec:** fold fix-core-configured-schema-runtime into the canonical SDK spec ([#816](https://github.com/nandohdc/bloodtrail/issues/816)) ([bb2efda](https://github.com/nandohdc/bloodtrail/commit/bb2efda594e741c937bbcb1b90d2c19103d60add))
* **openspec:** fold fix-core-default-identifiers-uniqueness into the canonical SDK spec ([#796](https://github.com/nandohdc/bloodtrail/issues/796)) ([c6b7111](https://github.com/nandohdc/bloodtrail/commit/c6b71113a779a7d192557b041d45b9eadcba3d7f))
* **openspec:** fold fix-core-outcome-commit-consistency into the canonical SDK spec ([#812](https://github.com/nandohdc/bloodtrail/issues/812)) ([27cabe6](https://github.com/nandohdc/bloodtrail/commit/27cabe6eec2597baa4551739901d4a67e468aa02))
* **openspec:** fold fix-core-outcome-commit-consistency into the canonical SDK spec ([#812](https://github.com/nandohdc/bloodtrail/issues/812)) ([5462f7a](https://github.com/nandohdc/bloodtrail/commit/5462f7aefa3a1e460fc24814068789447e8e71f2))
* **openspec:** fold fix-core-provider-fault-containment into the canonical SDK spec ([#811](https://github.com/nandohdc/bloodtrail/issues/811)) ([0815c81](https://github.com/nandohdc/bloodtrail/commit/0815c81378a1c426349f54ed3e2f65eabcbd5ae3))
* **openspec:** fold fix-core-provider-fault-containment into the canonical SDK spec ([#811](https://github.com/nandohdc/bloodtrail/issues/811)) ([4d57813](https://github.com/nandohdc/bloodtrail/commit/4d5781355f0b6e0fef4acc052d34384b0ace42fe))
* **openspec:** fold fix-core-transaction-bound-commit-state into the canonical SDK spec ([#797](https://github.com/nandohdc/bloodtrail/issues/797)) ([49a88d5](https://github.com/nandohdc/bloodtrail/commit/49a88d598f87052836cb56b75e7364d1e4ad2288))
* **openspec:** fold fix-delivery-shutdown-accounting-invariant into the canonical spec ([#957](https://github.com/nandohdc/bloodtrail/issues/957), [#958](https://github.com/nandohdc/bloodtrail/issues/958)) ([b42e3c1](https://github.com/nandohdc/bloodtrail/commit/b42e3c15abd9cfec14c7b18551caff483556799d))
* **openspec:** fold fix-delivery-shutdown-accounting-invariant into the canonical spec ([#957](https://github.com/nandohdc/bloodtrail/issues/957), [#958](https://github.com/nandohdc/bloodtrail/issues/958)) ([75931e1](https://github.com/nandohdc/bloodtrail/commit/75931e1fa18ed0d21f5252ff227f6cd7e924a3aa))
* **openspec:** fold fix-kit-receiver-capacity-status into the canonical Node binding spec ([#798](https://github.com/nandohdc/bloodtrail/issues/798)) ([006d1e9](https://github.com/nandohdc/bloodtrail/commit/006d1e99b662f467c78c1ecf3ae4d8a054ca95a0))
* **openspec:** fold fix-kit-receiver-capacity-status into the canonical Node binding spec ([#798](https://github.com/nandohdc/bloodtrail/issues/798)) ([e271d2f](https://github.com/nandohdc/bloodtrail/commit/e271d2f23e0ed5d57218e598c9c2f908083407ca))
* **openspec:** fold fraud-evidence-profile into the canonical specs ([#807](https://github.com/nandohdc/bloodtrail/issues/807)) ([a435045](https://github.com/nandohdc/bloodtrail/commit/a435045e06929881d92528ec55761ef67abf1118))
* **openspec:** fold fraud-evidence-profile into the canonical specs ([#807](https://github.com/nandohdc/bloodtrail/issues/807)) ([d72121e](https://github.com/nandohdc/bloodtrail/commit/d72121eb54ed917646b66912769131280f32e73e)), closes [#795](https://github.com/nandohdc/bloodtrail/issues/795)
* **openspec:** fold kit gate hardening deltas into the canonical Node binding spec ([#718](https://github.com/nandohdc/bloodtrail/issues/718)) ([c398f24](https://github.com/nandohdc/bloodtrail/commit/c398f2482994c80d1f14e67d3a5720b535a06869))
* **openspec:** fold kit gate hardening deltas into the canonical Node binding spec ([#718](https://github.com/nandohdc/bloodtrail/issues/718)) ([96c012b](https://github.com/nandohdc/bloodtrail/commit/96c012b8fb23caa066a156ceab0cd5cd6f2e2a65))
* **openspec:** fold refuse-oversized-transaction-critical-occurrence into the canonical spec ([#945](https://github.com/nandohdc/bloodtrail/issues/945)) ([0f14050](https://github.com/nandohdc/bloodtrail/commit/0f140507b7af9c9562f2e38699024322a56cb47d))
* **openspec:** fold refuse-oversized-transaction-critical-occurrence into the canonical spec ([#945](https://github.com/nandohdc/bloodtrail/issues/945)) ([7ac6e16](https://github.com/nandohdc/bloodtrail/commit/7ac6e16b8b8019fea0f8b03d19d986b81a7fbd68))
* **openspec:** fold run-active-harness-self-tests-in-ci into canonical ci-topology ([#877](https://github.com/nandohdc/bloodtrail/issues/877)) ([b1baaba](https://github.com/nandohdc/bloodtrail/commit/b1baaba1a1227b8eb49948e8fd8a45d13ef315ba))
* **openspec:** fold run-active-harness-self-tests-in-ci into canonical ci-topology ([#877](https://github.com/nandohdc/bloodtrail/issues/877)) ([fdfd7bc](https://github.com/nandohdc/bloodtrail/commit/fdfd7bc67663bf14c0a34086fbe88af77db867df))
* **openspec:** fold the [#796](https://github.com/nandohdc/bloodtrail/issues/796) and [#797](https://github.com/nandohdc/bloodtrail/issues/797) changes into the canonical SDK spec ([8d8decc](https://github.com/nandohdc/bloodtrail/commit/8d8decc9d23b9eb948b4e1a26ae7581e4fe639b9))
* **openspec:** name the explicit free-function runtime in the containment scenario ([#816](https://github.com/nandohdc/bloodtrail/issues/816)) ([5d04abc](https://github.com/nandohdc/bloodtrail/commit/5d04abcb66e6d25a1ae7b02ea3833027976db571))
* **openspec:** name the order test in fix-delivery-shutdown-accounting-invariant's proposal ([#957](https://github.com/nandohdc/bloodtrail/issues/957), [#958](https://github.com/nandohdc/bloodtrail/issues/958)) ([2698dc2](https://github.com/nandohdc/bloodtrail/commit/2698dc2f41bf9f170bdca128ee6af23f78afc019))
* **openspec:** own F's R3-T038 test for the R10 fold ([#943](https://github.com/nandohdc/bloodtrail/issues/943), [#974](https://github.com/nandohdc/bloodtrail/issues/974)) ([c41b21e](https://github.com/nandohdc/bloodtrail/commit/c41b21e53779e8a4b05d8eba2b0e5575fc890097))
* **openspec:** own the scope gate's null control for fix-delivery-shutdown-accounting-invariant ([#957](https://github.com/nandohdc/bloodtrail/issues/957), [#958](https://github.com/nandohdc/bloodtrail/issues/958)) ([f24e726](https://github.com/nandohdc/bloodtrail/commit/f24e726f2d5789e4d5d1bfc9b482aa9cc5c6310e))
* **openspec:** own the scope gate's null control for fix-delivery-shutdown-accounting-invariant ([#957](https://github.com/nandohdc/bloodtrail/issues/957), [#958](https://github.com/nandohdc/bloodtrail/issues/958)) ([43d10aa](https://github.com/nandohdc/bloodtrail/commit/43d10aa0bebda3232a244ca5a0f4010fd473816e))
* **openspec:** own the scope gate's null control in correct-transaction-critical-commit-state-claims ([#913](https://github.com/nandohdc/bloodtrail/issues/913)) ([5516039](https://github.com/nandohdc/bloodtrail/commit/5516039fc3e0bee3bc2755f47111250fc76ae3f5))
* **openspec:** plan CodeScene gate follow-up ([#796](https://github.com/nandohdc/bloodtrail/issues/796)) ([7be47f3](https://github.com/nandohdc/bloodtrail/commit/7be47f33fb5cce13c632f815f06cc66a85760176))
* **openspec:** plan identifier review follow-up ([#796](https://github.com/nandohdc/bloodtrail/issues/796)) ([32ec681](https://github.com/nandohdc/bloodtrail/commit/32ec6811ca5d3692b9ae15b1eac9efb9a57f0d67))
* **openspec:** plan provider-fault review follow-up ([#811](https://github.com/nandohdc/bloodtrail/issues/811)) ([df6a61a](https://github.com/nandohdc/bloodtrail/commit/df6a61aab3f7acb3afae15709bbbc59698814449))
* **openspec:** plan transaction-bound review follow-up ([#797](https://github.com/nandohdc/bloodtrail/issues/797)) ([cb39bd0](https://github.com/nandohdc/bloodtrail/commit/cb39bd05d5e6bbef3fa0f422f1aed3b5df8d7b61))
* **openspec:** propose active harness CI coverage ([#877](https://github.com/nandohdc/bloodtrail/issues/877)) ([7a337b3](https://github.com/nandohdc/bloodtrail/commit/7a337b392015fb1db75027e8a71bc1927fed5f56))
* **openspec:** propose align-sdk-core-with-catalog-rules ([#861](https://github.com/nandohdc/bloodtrail/issues/861), [#862](https://github.com/nandohdc/bloodtrail/issues/862)) ([d79994f](https://github.com/nandohdc/bloodtrail/commit/d79994f8c64dbeb2445df4cf49b9a6e037f874e5))
* **openspec:** propose clarify-quickstart-first-accepted-event ([#756](https://github.com/nandohdc/bloodtrail/issues/756)) ([300d1a5](https://github.com/nandohdc/bloodtrail/commit/300d1a5bc411f9f9c49e67fbce7a4219d0310429))
* **openspec:** propose classify-assessment-source-as-planning-artifact ([#943](https://github.com/nandohdc/bloodtrail/issues/943)) ([c4bfa75](https://github.com/nandohdc/bloodtrail/commit/c4bfa75c764a0efa00775c31e8e5e6a7b1a48bcc))
* **openspec:** propose classify-assessment-source-as-planning-artifact ([#943](https://github.com/nandohdc/bloodtrail/issues/943)) ([5971ebc](https://github.com/nandohdc/bloodtrail/commit/5971ebc8c7091e42263f440e231767e7c47705cf)), closes [#913](https://github.com/nandohdc/bloodtrail/issues/913)
* **openspec:** propose closes-no-issue ([#744](https://github.com/nandohdc/bloodtrail/issues/744)) ([b3f9ba1](https://github.com/nandohdc/bloodtrail/commit/b3f9ba1d8e430249541cff107fa3bb9bd0acccb8))
* **openspec:** propose configured-runtime-only instance validation ([#816](https://github.com/nandohdc/bloodtrail/issues/816)) ([602b319](https://github.com/nandohdc/bloodtrail/commit/602b319ced5e43d28f9ac924eea9b3373d6a1332))
* **openspec:** propose correct-quickstart-failed-login ([#765](https://github.com/nandohdc/bloodtrail/issues/765)) ([6cf52ba](https://github.com/nandohdc/bloodtrail/commit/6cf52ba4d7100ebf339ee793abcdd90b2adebac5))
* **openspec:** propose correct-sdk-core-adr-change-pointers ([#832](https://github.com/nandohdc/bloodtrail/issues/832)) ([24a8a3b](https://github.com/nandohdc/bloodtrail/commit/24a8a3ba2e75135cf9782c1c34dcd5cdb892e823))
* **openspec:** propose correct-transaction-critical-commit-state-claims ([#913](https://github.com/nandohdc/bloodtrail/issues/913)) ([e729cbc](https://github.com/nandohdc/bloodtrail/commit/e729cbc6d8b7620b5f6fbd96693d3e69ca6d05ff))
* **openspec:** propose correct-transaction-critical-commit-state-claims ([#913](https://github.com/nandohdc/bloodtrail/issues/913)) ([520f70e](https://github.com/nandohdc/bloodtrail/commit/520f70e98323e172a5f411131e2f06021ab443ba))
* **openspec:** propose correct-transaction-critical-delivery-claims ([#859](https://github.com/nandohdc/bloodtrail/issues/859), [#860](https://github.com/nandohdc/bloodtrail/issues/860)) ([8bfb750](https://github.com/nandohdc/bloodtrail/commit/8bfb7505792521f72db3d59100fec954a4c0cc8a))
* **openspec:** propose correct-transaction-critical-partial-and-compensated-claims ([#869](https://github.com/nandohdc/bloodtrail/issues/869)) ([b123698](https://github.com/nandohdc/bloodtrail/commit/b1236984e3c5b370976425f175fbc755fae8371f))
* **openspec:** propose create-kit-destination-parents ([#757](https://github.com/nandohdc/bloodtrail/issues/757)) ([1765e27](https://github.com/nandohdc/bloodtrail/commit/1765e27050a99361c8dd8971cbf840da4fe6f2c5))
* **openspec:** propose derive-assessment-ordering-from-history ([#943](https://github.com/nandohdc/bloodtrail/issues/943), [#974](https://github.com/nandohdc/bloodtrail/issues/974)) ([c1ee9f8](https://github.com/nandohdc/bloodtrail/commit/c1ee9f88a7ac4e4457ed995509fb03b1676284f8))
* **openspec:** propose derive-assessment-ordering-from-history ([#943](https://github.com/nandohdc/bloodtrail/issues/943), [#974](https://github.com/nandohdc/bloodtrail/issues/974)) ([ef8bc73](https://github.com/nandohdc/bloodtrail/commit/ef8bc736093cbad1a51264e5ebb0f14a2f5d9856))
* **openspec:** propose document-delivery-shutdown-report-timing ([#932](https://github.com/nandohdc/bloodtrail/issues/932)) ([23e7f76](https://github.com/nandohdc/bloodtrail/commit/23e7f76d402d1f78cc1905f61da3ad089faf6e31))
* **openspec:** propose document-delivery-shutdown-report-timing ([#932](https://github.com/nandohdc/bloodtrail/issues/932)) ([eb0a889](https://github.com/nandohdc/bloodtrail/commit/eb0a88980deb8e1ec05400901eca80fdc6ded02b))
* **openspec:** propose document-own-service-kit-install ([#766](https://github.com/nandohdc/bloodtrail/issues/766)) ([f6797c7](https://github.com/nandohdc/bloodtrail/commit/f6797c7a25636d50653a7ae3aa0c4b093dcaea92))
* **openspec:** propose document-transaction-critical-redelivery ([#870](https://github.com/nandohdc/bloodtrail/issues/870)) ([b4481e6](https://github.com/nandohdc/bloodtrail/commit/b4481e683375793a232e9c358f7d9511886c5b19))
* **openspec:** propose document-transaction-critical-redelivery ([#870](https://github.com/nandohdc/bloodtrail/issues/870)) ([c493b17](https://github.com/nandohdc/bloodtrail/commit/c493b1753c751f224bdd11d911d967b30d1b71d6))
* **openspec:** propose exchange-outcome-classification ([#750](https://github.com/nandohdc/bloodtrail/issues/750)) ([5ee8510](https://github.com/nandohdc/bloodtrail/commit/5ee8510b611592b5ad81de91daa7b7ddfbf92ab9))
* **openspec:** propose fix-delivery-shutdown-accounting-invariant ([#957](https://github.com/nandohdc/bloodtrail/issues/957), [#958](https://github.com/nandohdc/bloodtrail/issues/958)) ([7671049](https://github.com/nandohdc/bloodtrail/commit/76710496de66762c494b3da65fa46e44bd23b4a8))
* **openspec:** propose fix-delivery-shutdown-accounting-invariant ([#957](https://github.com/nandohdc/bloodtrail/issues/957), [#958](https://github.com/nandohdc/bloodtrail/issues/958)) ([584289e](https://github.com/nandohdc/bloodtrail/commit/584289ec3a0dc0c0ae673c9b1fc0630aa2d43ac8))
* **openspec:** propose isolate-governance-fixtures-from-git-maintenance ([#775](https://github.com/nandohdc/bloodtrail/issues/775)) ([aa0c907](https://github.com/nandohdc/bloodtrail/commit/aa0c90791d067bf7cb75c7cebdc8763136f01284))
* **openspec:** propose isolate-kit-clone-from-git-maintenance ([#734](https://github.com/nandohdc/bloodtrail/issues/734)) ([c0faa4a](https://github.com/nandohdc/bloodtrail/commit/c0faa4ad11382999f4ff601503df4cc4b3f7b29e))
* **openspec:** propose isolate-normative-precedence-fixtures-from-git-maintenance ([#780](https://github.com/nandohdc/bloodtrail/issues/780)) ([e5b4e20](https://github.com/nandohdc/bloodtrail/commit/e5b4e2029df5a8116a1435d8f179494125de8a20))
* **openspec:** propose isolate-verification-clones-from-git-maintenance ([#772](https://github.com/nandohdc/bloodtrail/issues/772)) ([2b7ab76](https://github.com/nandohdc/bloodtrail/commit/2b7ab764f481240aca4912a8b084fa5a04c4c6f3))
* **openspec:** propose kit receiver capacity status ([#798](https://github.com/nandohdc/bloodtrail/issues/798)) ([9a31651](https://github.com/nandohdc/bloodtrail/commit/9a316519fcaab7f41384267cac85d558d9415721))
* **openspec:** propose outcome and commit-state agreement ([#812](https://github.com/nandohdc/bloodtrail/issues/812)) ([a75771c](https://github.com/nandohdc/bloodtrail/commit/a75771cc72139de8d3a80c15ed64aa57673b711a))
* **openspec:** propose provider-fault containment ([#811](https://github.com/nandohdc/bloodtrail/issues/811)) ([e70e3db](https://github.com/nandohdc/bloodtrail/commit/e70e3db95880926534fe8c1ef7c8978ced719be3))
* **openspec:** propose refuse-existing-kit-output ([#760](https://github.com/nandohdc/bloodtrail/issues/760)) ([9c014b1](https://github.com/nandohdc/bloodtrail/commit/9c014b1f93d5e168a7e538472871f9dc79c20e56))
* **openspec:** propose refuse-oversized-transaction-critical-occurrence ([#945](https://github.com/nandohdc/bloodtrail/issues/945)) ([893ea04](https://github.com/nandohdc/bloodtrail/commit/893ea04d97f751826c1587ae574632cbbf7a15cd))
* **openspec:** propose refuse-oversized-transaction-critical-occurrence ([#945](https://github.com/nandohdc/bloodtrail/issues/945)) ([5829957](https://github.com/nandohdc/bloodtrail/commit/58299577d50a4fddeab314c024414e946495a01d))
* **openspec:** propose require-valid-kit-npm-tree ([#769](https://github.com/nandohdc/bloodtrail/issues/769)) ([d555109](https://github.com/nandohdc/bloodtrail/commit/d555109551393dc918b04be62c3034342ed3db4b))
* **openspec:** propose the collector live PoC deployment ([#973](https://github.com/nandohdc/bloodtrail/issues/973)) ([8d4e411](https://github.com/nandohdc/bloodtrail/commit/8d4e411e18a0f8208b62e13fca670dd4034e8d18))
* **openspec:** propose the collector live PoC deployment ([#973](https://github.com/nandohdc/bloodtrail/issues/973)) ([74208eb](https://github.com/nandohdc/bloodtrail/commit/74208eb18b8676ac5689dd26400ffbb6a7532c61)), closes [#975](https://github.com/nandohdc/bloodtrail/issues/975)
* **openspec:** propose transaction-bound commit-state fix ([#797](https://github.com/nandohdc/bloodtrail/issues/797)) ([4b2265c](https://github.com/nandohdc/bloodtrail/commit/4b2265ce108a506ac53edde365a1664b45eb59f2))
* **openspec:** propose upgrade-fast-uri-3-1-9 ([36a559c](https://github.com/nandohdc/bloodtrail/commit/36a559c03e7d86a5726b1f8e3cae79a40fb579b6))
* **openspec:** propose verify-fraud-evidence-delivery ([#835](https://github.com/nandohdc/bloodtrail/issues/835)) ([c2e47f0](https://github.com/nandohdc/bloodtrail/commit/c2e47f03a67de8abf982d6c50d465a61663aae65))
* **openspec:** propose verify-fraud-evidence-delivery ([#835](https://github.com/nandohdc/bloodtrail/issues/835)) ([3bc1d09](https://github.com/nandohdc/bloodtrail/commit/3bc1d0949230040d98961ea56da066b5a8d162f8)), closes [#833](https://github.com/nandohdc/bloodtrail/issues/833)
* **openspec:** propose verify-fraud-evidence-sufficiency ([#795](https://github.com/nandohdc/bloodtrail/issues/795)) ([798e88d](https://github.com/nandohdc/bloodtrail/commit/798e88dd5a58ed6b7f094c440f41b5b977ffbc32))
* **openspec:** propose verify-fraud-evidence-sufficiency ([#795](https://github.com/nandohdc/bloodtrail/issues/795)) ([e593814](https://github.com/nandohdc/bloodtrail/commit/e593814bbe5e19409c63a8f9a680b4434264aa62))
* **openspec:** propose work-item-key ([#743](https://github.com/nandohdc/bloodtrail/issues/743)) ([9c9d431](https://github.com/nandohdc/bloodtrail/commit/9c9d43129a0ebf42767dbb5c6b97b1d46aa6f091))
* **openspec:** qualify declared load driver provenance ([#838](https://github.com/nandohdc/bloodtrail/issues/838)) ([3eb4392](https://github.com/nandohdc/bloodtrail/commit/3eb43928e754a8935b8e7a1e50bb7f85f09c60db))
* **openspec:** re-freeze the sequential authorization plan against current main ([#972](https://github.com/nandohdc/bloodtrail/issues/972)) ([82da9f6](https://github.com/nandohdc/bloodtrail/commit/82da9f6f8ed50c4b6a1224c6844ac18aaecf8a75))
* **openspec:** re-freeze the sequential authorization plan against current main ([#972](https://github.com/nandohdc/bloodtrail/issues/972)) ([f110b69](https://github.com/nandohdc/bloodtrail/commit/f110b6997d7c8b600e501222fe07125cf9efa2ed))
* **openspec:** reconcile contract fast-uri delivery records ([#893](https://github.com/nandohdc/bloodtrail/issues/893)) ([dd7dbd2](https://github.com/nandohdc/bloodtrail/commit/dd7dbd2d11e167dbde435d5909649e2499abe053))
* **openspec:** reconcile dependency records with merged update ([#893](https://github.com/nandohdc/bloodtrail/issues/893)) ([ae51eca](https://github.com/nandohdc/bloodtrail/commit/ae51ecae6f8fac2b5f3175237d71c400add792bc))
* **openspec:** reconcile the fraud-evidence profile with Stage P ([#805](https://github.com/nandohdc/bloodtrail/issues/805)) ([fca1472](https://github.com/nandohdc/bloodtrail/commit/fca1472f3eb64a4a30ab9f70add073aafd870cc9)), closes [#795](https://github.com/nandohdc/bloodtrail/issues/795)
* **openspec:** record assessment ordering again for refuse-oversized-transaction-critical-occurrence ([#945](https://github.com/nandohdc/bloodtrail/issues/945)) ([c84acd5](https://github.com/nandohdc/bloodtrail/commit/c84acd5e90586d82e7353b3274d8d13268cc69a7))
* **openspec:** record assessment ordering for correct-transaction-critical-commit-state-claims ([#913](https://github.com/nandohdc/bloodtrail/issues/913)) ([ff174f5](https://github.com/nandohdc/bloodtrail/commit/ff174f519ac46fa2d7457494f892616d7851f75e))
* **openspec:** record assessment ordering for correct-transaction-critical-commit-state-claims ([#913](https://github.com/nandohdc/bloodtrail/issues/913)) ([1c4c84c](https://github.com/nandohdc/bloodtrail/commit/1c4c84c15a8ca869e51d10d315d690ea3dc05939))
* **openspec:** record assessment ordering for document-delivery-shutdown-report-timing ([#932](https://github.com/nandohdc/bloodtrail/issues/932)) ([e66fc76](https://github.com/nandohdc/bloodtrail/commit/e66fc76fec8e5b0243f0936718b1d37ddbe582ba))
* **openspec:** record assessment ordering for fix-delivery-shutdown-accounting-invariant ([#957](https://github.com/nandohdc/bloodtrail/issues/957), [#958](https://github.com/nandohdc/bloodtrail/issues/958)) ([d9c1fdb](https://github.com/nandohdc/bloodtrail/commit/d9c1fdbbbb295e42f157af005db8c112e7df7ff1))
* **openspec:** record assessment ordering for refuse-oversized-transaction-critical-occurrence ([#945](https://github.com/nandohdc/bloodtrail/issues/945)) ([ab8b3b6](https://github.com/nandohdc/bloodtrail/commit/ab8b3b6bf9d9ca4242285f727e9c2998e8678138))
* **openspec:** record completed tasks for [#869](https://github.com/nandohdc/bloodtrail/issues/869) ([8a33c5d](https://github.com/nandohdc/bloodtrail/commit/8a33c5d7dcb38024a8de1b3fb4484a8738f7b658))
* **openspec:** record contract reuse and CI repair verification ([#888](https://github.com/nandohdc/bloodtrail/issues/888)) ([4eaa1f7](https://github.com/nandohdc/bloodtrail/commit/4eaa1f7f31821584331676c10106337171b05868))
* **openspec:** record contract toolchain verification ([#893](https://github.com/nandohdc/bloodtrail/issues/893)) ([b3aafe4](https://github.com/nandohdc/bloodtrail/commit/b3aafe432a88f14514d32c65366e03a66bf9f403))
* **openspec:** record identifier remediation verification ([#796](https://github.com/nandohdc/bloodtrail/issues/796)) ([49f60e0](https://github.com/nandohdc/bloodtrail/commit/49f60e0469f1e5ba7da77632e63190246fbe343b))
* **openspec:** record implementation evidence for classify-assessment-source-as-planning-artifact ([#943](https://github.com/nandohdc/bloodtrail/issues/943)) ([87f7354](https://github.com/nandohdc/bloodtrail/commit/87f73544b7c76b01ab5ba39b7cbca44d6c3fc29c))
* **openspec:** record implementation tasks for document-delivery-shutdown-report-timing ([#932](https://github.com/nandohdc/bloodtrail/issues/932)) ([31b8c86](https://github.com/nandohdc/bloodtrail/commit/31b8c86b0faeba93ce4a67dd7c6a77ea52dc53b9))
* **openspec:** record outcome and commit-state task evidence ([#812](https://github.com/nandohdc/bloodtrail/issues/812)) ([f3ce8ff](https://github.com/nandohdc/bloodtrail/commit/f3ce8ffac10a8293167c60b4a2ef34ff578a462a))
* **openspec:** record owner decisions for default identifiers ([#796](https://github.com/nandohdc/bloodtrail/issues/796)) ([bace993](https://github.com/nandohdc/bloodtrail/commit/bace993dff992d0431bcbd22571b6268b199399a))
* **openspec:** record the align-sdk-core-with-catalog-rules evidence ([#861](https://github.com/nandohdc/bloodtrail/issues/861), [#862](https://github.com/nandohdc/bloodtrail/issues/862)) ([a953448](https://github.com/nandohdc/bloodtrail/commit/a953448d0b18c7f6ecedcc972d2327728c1db885))
* **openspec:** record the confirmed load probe requirements ([#838](https://github.com/nandohdc/bloodtrail/issues/838)) ([204f0f3](https://github.com/nandohdc/bloodtrail/commit/204f0f31faa4fcf92e8870e7731683823225a81b))
* **openspec:** record the correct-transaction-critical-delivery-claims evidence ([#859](https://github.com/nandohdc/bloodtrail/issues/859), [#860](https://github.com/nandohdc/bloodtrail/issues/860)) ([c90f34c](https://github.com/nandohdc/bloodtrail/commit/c90f34cf874a28b04e32f626ffdbcc3be3a5c5d2))
* **openspec:** record the D12/D15 live PoC authorization ([#973](https://github.com/nandohdc/bloodtrail/issues/973)) ([6aabdc6](https://github.com/nandohdc/bloodtrail/commit/6aabdc6f398e609e0675b0ae0b612788927f3584))
* **openspec:** record the delegated Stage P completion ([#795](https://github.com/nandohdc/bloodtrail/issues/795)) ([9db1c21](https://github.com/nandohdc/bloodtrail/commit/9db1c21cf784e8e9e1f6a398099da4ac53246295))
* **openspec:** record the derive-assessment-ordering implementation ([#943](https://github.com/nandohdc/bloodtrail/issues/943), [#974](https://github.com/nandohdc/bloodtrail/issues/974)) ([d02e9df](https://github.com/nandohdc/bloodtrail/commit/d02e9dfac1d4e15a51cef574d9941ce5d256a2ca))
* **openspec:** record the derive-assessment-ordering verification ([#943](https://github.com/nandohdc/bloodtrail/issues/943), [#974](https://github.com/nandohdc/bloodtrail/issues/974)) ([956f637](https://github.com/nandohdc/bloodtrail/commit/956f6375771d089d5c541838c4bbe24203f2607f))
* **openspec:** record the live PoC authorization and the proposal merge ([#973](https://github.com/nandohdc/bloodtrail/issues/973), [#975](https://github.com/nandohdc/bloodtrail/issues/975)) ([3bcb8fb](https://github.com/nandohdc/bloodtrail/commit/3bcb8fb85cca7e51b0e58092a8c4fd9aecd33ce7))
* **openspec:** record the live PoC authorization and the proposal merge ([#973](https://github.com/nandohdc/bloodtrail/issues/973), [#975](https://github.com/nandohdc/bloodtrail/issues/975)) ([64e7878](https://github.com/nandohdc/bloodtrail/commit/64e78787f76ea7c13c4ce426483b62d82f75bf4c))
* **openspec:** record the load probe's design ([#838](https://github.com/nandohdc/bloodtrail/issues/838)) ([e38c3d6](https://github.com/nandohdc/bloodtrail/commit/e38c3d67d10e29e48033153844a94a7b42234f8b)), closes [#795](https://github.com/nandohdc/bloodtrail/issues/795)
* **openspec:** record the named-delivery lifecycle evidence ([#816](https://github.com/nandohdc/bloodtrail/issues/816)) ([ea59937](https://github.com/nandohdc/bloodtrail/commit/ea599379621a3502a4246204a765e37efade0507))
* **openspec:** record the outages probe's fault and pass design ([#837](https://github.com/nandohdc/bloodtrail/issues/837)) ([961330e](https://github.com/nandohdc/bloodtrail/commit/961330e852fe3f15f8411166497dc1e13d96070c)), closes [#795](https://github.com/nandohdc/bloodtrail/issues/795)
* **openspec:** record the P-attr run evidence ([#802](https://github.com/nandohdc/bloodtrail/issues/802)) ([0e9cafb](https://github.com/nandohdc/bloodtrail/commit/0e9cafbc5ca902b3f52447d09625f88edd489811))
* **openspec:** record the P-attr run evidence ([#802](https://github.com/nandohdc/bloodtrail/issues/802)) ([abcbefa](https://github.com/nandohdc/bloodtrail/commit/abcbefa03d5b0afc610deb712d7f4ded5a9e82be)), closes [#795](https://github.com/nandohdc/bloodtrail/issues/795)
* **openspec:** record the P-D run evidence ([#801](https://github.com/nandohdc/bloodtrail/issues/801)) ([cc4fdf5](https://github.com/nandohdc/bloodtrail/commit/cc4fdf5a3309db5077b85c4954c916b9ba902b8e))
* **openspec:** record the P-D run evidence ([#801](https://github.com/nandohdc/bloodtrail/issues/801)) ([d47021a](https://github.com/nandohdc/bloodtrail/commit/d47021a481a3e2f9bf1922f447b05fee464131e4)), closes [#795](https://github.com/nandohdc/bloodtrail/issues/795)
* **openspec:** record the P-E run evidence ([#803](https://github.com/nandohdc/bloodtrail/issues/803)) ([0f3e02a](https://github.com/nandohdc/bloodtrail/commit/0f3e02a7f50aed916ea0fd1e717330f0632db317))
* **openspec:** record the P-E run evidence ([#803](https://github.com/nandohdc/bloodtrail/issues/803)) ([830d225](https://github.com/nandohdc/bloodtrail/commit/830d225419d3b634c6bbdbedd141612a68fe105f)), closes [#795](https://github.com/nandohdc/bloodtrail/issues/795)
* **openspec:** record the P-ids run evidence ([#800](https://github.com/nandohdc/bloodtrail/issues/800)) ([dbdd093](https://github.com/nandohdc/bloodtrail/commit/dbdd0936ba874d7b622403103644206c4a6fa56f))
* **openspec:** record the P-ids run evidence ([#800](https://github.com/nandohdc/bloodtrail/issues/800)) ([109b77e](https://github.com/nandohdc/bloodtrail/commit/109b77ef2fc9d2f9d875e0f63ee92fbabd2f3315)), closes [#795](https://github.com/nandohdc/bloodtrail/issues/795)
* **openspec:** record the P-map run evidence ([#804](https://github.com/nandohdc/bloodtrail/issues/804)) ([91f4686](https://github.com/nandohdc/bloodtrail/commit/91f46861413ffb3d81592b471dc47515762a3696))
* **openspec:** record the P-map run evidence ([#804](https://github.com/nandohdc/bloodtrail/issues/804)) ([a4fe6ac](https://github.com/nandohdc/bloodtrail/commit/a4fe6ac5e1b27d0299267b0ea0c4e3e78dff25a6)), closes [#795](https://github.com/nandohdc/bloodtrail/issues/795)
* **openspec:** record the red R10 ordering tests ([#943](https://github.com/nandohdc/bloodtrail/issues/943), [#974](https://github.com/nandohdc/bloodtrail/issues/974)) ([125f2a6](https://github.com/nandohdc/bloodtrail/commit/125f2a6e99efc8bdbf3653fa2f6a81d1966c8539))
* **openspec:** record the Stage 2 load run evidence ([#838](https://github.com/nandohdc/bloodtrail/issues/838)) ([5c5b8cb](https://github.com/nandohdc/bloodtrail/commit/5c5b8cbf2b5472ce2ca5e2bbae13d5d7e579ab4e))
* **openspec:** record the Stage 2 load run evidence ([#838](https://github.com/nandohdc/bloodtrail/issues/838)) ([6068196](https://github.com/nandohdc/bloodtrail/commit/60681960ca31efd5ddbace2926be5b0df7190fa5)), closes [#795](https://github.com/nandohdc/bloodtrail/issues/795)
* **openspec:** record the Stage 2 outages run evidence ([#837](https://github.com/nandohdc/bloodtrail/issues/837)) ([1961a11](https://github.com/nandohdc/bloodtrail/commit/1961a11892766c2b63674eefd8d16ac08511096a))
* **openspec:** record the Stage 2 outages run evidence ([#837](https://github.com/nandohdc/bloodtrail/issues/837)) ([c35f9a9](https://github.com/nandohdc/bloodtrail/commit/c35f9a943ab552fe22f10e2fc645a0a6f035fe22)), closes [#795](https://github.com/nandohdc/bloodtrail/issues/795)
* **openspec:** record the Stage 2 tracer build decisions in the design ([#836](https://github.com/nandohdc/bloodtrail/issues/836)) ([2c67613](https://github.com/nandohdc/bloodtrail/commit/2c6761347c7d09bf96e3010ad1d6c690be3ea227))
* **openspec:** record the Stage 2 tracer run evidence ([#836](https://github.com/nandohdc/bloodtrail/issues/836)) ([e114941](https://github.com/nandohdc/bloodtrail/commit/e1149415ef4bd59856de8a696f43e66ead118680))
* **openspec:** record the Stage 2 tracer run evidence ([#836](https://github.com/nandohdc/bloodtrail/issues/836)) ([71ebc6d](https://github.com/nandohdc/bloodtrail/commit/71ebc6d650279e53c1476ffd7c0dbd72cf93be34)), closes [#795](https://github.com/nandohdc/bloodtrail/issues/795)
* **openspec:** record upgrade-fast-uri-3-1-9 verification ([3cf9091](https://github.com/nandohdc/bloodtrail/commit/3cf90918f96a6df1b4da3949c87bbe22e1a5eaae))
* **openspec:** record verification evidence for correct-transaction-critical-commit-state-claims ([#913](https://github.com/nandohdc/bloodtrail/issues/913)) ([373eb2b](https://github.com/nandohdc/bloodtrail/commit/373eb2b19390dfd778e218c92e547db84d516879))
* **openspec:** record verification evidence for fix-delivery-shutdown-accounting-invariant ([#957](https://github.com/nandohdc/bloodtrail/issues/957), [#958](https://github.com/nandohdc/bloodtrail/issues/958)) ([9707ecf](https://github.com/nandohdc/bloodtrail/commit/9707ecf68ca096915fd2837b3414ee7ddc3de0cc))
* **openspec:** record verification evidence for refuse-oversized-transaction-critical-occurrence ([#945](https://github.com/nandohdc/bloodtrail/issues/945)) ([b3f18bf](https://github.com/nandohdc/bloodtrail/commit/b3f18bf7d8902a7cd42b161f28a393e7fc339cfb))
* **openspec:** remove the P-map harness's DeepScan null-check flows ([#804](https://github.com/nandohdc/bloodtrail/issues/804)) ([18efa6d](https://github.com/nandohdc/bloodtrail/commit/18efa6d57756976c0973c7d28ecf91f68cce941b))
* **openspec:** remove the P-map harness's DeepScan null-check flows ([#804](https://github.com/nandohdc/bloodtrail/issues/804)) ([16c2ff8](https://github.com/nandohdc/bloodtrail/commit/16c2ff8b8d39a3417e0918332b4dbb644cd7a2da)), closes [#795](https://github.com/nandohdc/bloodtrail/issues/795)
* **openspec:** state the handoff copy in correct-transaction-critical-commit-state-claims ([#913](https://github.com/nandohdc/bloodtrail/issues/913)) ([3808300](https://github.com/nandohdc/bloodtrail/commit/38083004d1d7256e9f0a82def80724c5d48195bb))
* **openspec:** state when the delivery shutdown report resolves in fix-delivery-shutdown-accounting-invariant ([#957](https://github.com/nandohdc/bloodtrail/issues/957), [#958](https://github.com/nandohdc/bloodtrail/issues/958)) ([c25016d](https://github.com/nandohdc/bloodtrail/commit/c25016dde980ea6ec0c41a45224e01de0ac040f1))
* **openspec:** tick Stage 2 verification and fold tasks ([#846](https://github.com/nandohdc/bloodtrail/issues/846)) ([9f2fde0](https://github.com/nandohdc/bloodtrail/commit/9f2fde0e23ef0e0c21cae905d7e640be2182bb96))
* **openspec:** tick Stage 2 verification and fold tasks ([#846](https://github.com/nandohdc/bloodtrail/issues/846)) ([4c3c993](https://github.com/nandohdc/bloodtrail/commit/4c3c9933c16ba4cf1166da2bf72b5e066effc157)), closes [#833](https://github.com/nandohdc/bloodtrail/issues/833)
* **openspec:** tick task 10.1 for the Stage 2 consumer profile ([#844](https://github.com/nandohdc/bloodtrail/issues/844)) ([1843ff6](https://github.com/nandohdc/bloodtrail/commit/1843ff6389fd262e3f1c4deadf2d3bd41d2e1f35))
* **openspec:** tick task 10.1 for the Stage 2 consumer profile ([#844](https://github.com/nandohdc/bloodtrail/issues/844)) ([e9b93a2](https://github.com/nandohdc/bloodtrail/commit/e9b93a26cfca1ad2455ba34d2dc34bf2a6c11232)), closes [#833](https://github.com/nandohdc/bloodtrail/issues/833)
* **openspec:** tighten verify-fraud-evidence-sufficiency proposal wording ([#795](https://github.com/nandohdc/bloodtrail/issues/795)) ([67a22b7](https://github.com/nandohdc/bloodtrail/commit/67a22b725dc205e3c48e90f634b00ed4a7770a07))
* **openspec:** track the P-E run-4 tick in the handoff test ([#803](https://github.com/nandohdc/bloodtrail/issues/803)) ([8e6cdf7](https://github.com/nandohdc/bloodtrail/commit/8e6cdf781445574c67883a465eb37581ca14b5ab)), closes [#795](https://github.com/nandohdc/bloodtrail/issues/795)
* **openspec:** update verification evidence for refuse-oversized-transaction-critical-occurrence ([#945](https://github.com/nandohdc/bloodtrail/issues/945)) ([3879b9b](https://github.com/nandohdc/bloodtrail/commit/3879b9b120399ac2daa4493a9638df10573c5be1))
* **openspec:** withdraw F authority and exact-byte review steps and record unsigned fold plan ([#972](https://github.com/nandohdc/bloodtrail/issues/972)) ([1ed47ce](https://github.com/nandohdc/bloodtrail/commit/1ed47ce445b4f6cffb0c15d5cbecd1bf3baa68d4))
* **openspec:** withdraw F authority and exact-byte review steps and record unsigned fold plan ([#972](https://github.com/nandohdc/bloodtrail/issues/972)) ([62a508e](https://github.com/nandohdc/bloodtrail/commit/62a508ed97221ed10f6d68a26149f7ab197dd2f3)), closes [#1004](https://github.com/nandohdc/bloodtrail/issues/1004)
* **plans:** add open issues implementation and closure plan ([6a20a44](https://github.com/nandohdc/bloodtrail/commit/6a20a442a174a22a411b934a05fd0241e7fe66c2))
* **plans:** add the audit of the open-issues plan against execution ([#833](https://github.com/nandohdc/bloodtrail/issues/833)) ([b92e4fc](https://github.com/nandohdc/bloodtrail/commit/b92e4fca1d6ffbd327af7a604122e5e4f162782e))
* **plans:** publish the open-issues plan and its execution audit ([#833](https://github.com/nandohdc/bloodtrail/issues/833)) ([7eae329](https://github.com/nandohdc/bloodtrail/commit/7eae329a770ed846c00e03f6aa5336cfe40ff4c8))
* **release:** generalize post-release version check ([#745](https://github.com/nandohdc/bloodtrail/issues/745)) ([3db5b02](https://github.com/nandohdc/bloodtrail/commit/3db5b02427f371cafd38876d3aa9433c47b49a6b))
* **release:** generalize post-release version check ([#745](https://github.com/nandohdc/bloodtrail/issues/745)) ([cff270e](https://github.com/nandohdc/bloodtrail/commit/cff270ef580e25026a925c5b023ac1a5079f406b))
* **reviews:** add fraud readiness and fingerprintjs research reports ([5d931ad](https://github.com/nandohdc/bloodtrail/commit/5d931ad695fb10db3fe51e6b151352447e21d822))
* **reviews:** add fraud readiness and fingerprintjs research reports ([225aaa0](https://github.com/nandohdc/bloodtrail/commit/225aaa01fb8c9f70e1382dc2e68424d78f5f014a))
* **sdk-core:** align provider-fault docs with review ([#811](https://github.com/nandohdc/bloodtrail/issues/811)) ([dd7ffe7](https://github.com/nandohdc/bloodtrail/commit/dd7ffe70ce519a2bd0e3e7b098878e46052c9107))
* **sdk-core:** align transaction-bound docs with project conventions ([#797](https://github.com/nandohdc/bloodtrail/issues/797)) ([15c7ff8](https://github.com/nandohdc/bloodtrail/commit/15c7ff814ef784f5feaedc632031386235bba07c))
* **sdk-core:** describe provider-fault rebuilding without internal names ([#811](https://github.com/nandohdc/bloodtrail/issues/811)) ([c6ccefe](https://github.com/nandohdc/bloodtrail/commit/c6ccefe172be8ec10fb2526c03b05eb8c98361f0))
* **sdk-core:** document configured-runtime-only validation ([#816](https://github.com/nandohdc/bloodtrail/issues/816)) ([6d9dc4f](https://github.com/nandohdc/bloodtrail/commit/6d9dc4f6b2d1cea8c95f5b0bd27c4dd798b84749))
* **sdk-core:** document cryptographic identifier guarantees ([#796](https://github.com/nandohdc/bloodtrail/issues/796)) ([4f12bfb](https://github.com/nandohdc/bloodtrail/commit/4f12bfb50e728f8207acba5faede99f1ae02e552))
* **sdk-core:** document host crypto requirement and identifier terms ([#796](https://github.com/nandohdc/bloodtrail/issues/796)) ([6956378](https://github.com/nandohdc/bloodtrail/commit/695637870c82d371e8a4918951a3167f60efbc4d))
* **sdk-core:** document outcome and commit-state agreement ([#812](https://github.com/nandohdc/bloodtrail/issues/812)) ([ed3faf4](https://github.com/nandohdc/bloodtrail/commit/ed3faf4237d2560374969e171fb359e01a05dbc3))
* **sdk-core:** document provider-fault containment ([#811](https://github.com/nandohdc/bloodtrail/issues/811)) ([2b6a19a](https://github.com/nandohdc/bloodtrail/commit/2b6a19a43f629f432f0e53f823cd5de8cdc377ec))
* **sdk-core:** explain the outcome rule tables and glossary entry ([#812](https://github.com/nandohdc/bloodtrail/issues/812)) ([056d4b2](https://github.com/nandohdc/bloodtrail/commit/056d4b27d20d1b81aaa9a13fb3ceec2401ab0d4b))
* **sdk-core:** point ADR-SDK-013 to 017 at their archived changes ([#832](https://github.com/nandohdc/bloodtrail/issues/832)) ([37a2b19](https://github.com/nandohdc/bloodtrail/commit/37a2b198d469f67cb9c3a0041cfc6f837f27a807))
* **sdk-core:** point ADR-SDK-013 to 017 at their archived changes ([#832](https://github.com/nandohdc/bloodtrail/issues/832)) ([4e06fe6](https://github.com/nandohdc/bloodtrail/commit/4e06fe62ecc86d509cdd8ea6ec77e38b2c33d623))
* **sdk-core:** record that failed authentication carries only a credential target ([#862](https://github.com/nandohdc/bloodtrail/issues/862)) ([31a1bec](https://github.com/nandohdc/bloodtrail/commit/31a1becf8e3680a754a8e972d06f3a9c16b4011d))
* **sdk-core:** record the claimed-tenant refusal as SDK policy ([#861](https://github.com/nandohdc/bloodtrail/issues/861)) ([0c75d11](https://github.com/nandohdc/bloodtrail/commit/0c75d11182b93ca289ce8cd5553c7402d1f596b2))
* **sdk-core:** require operation evidence for every outcome ([#797](https://github.com/nandohdc/bloodtrail/issues/797)) ([975519e](https://github.com/nandohdc/bloodtrail/commit/975519e6e349310e5e21272b37c398c38b48937e))
* **sdk-node:** describe PREMATURE_SUCCESS on every validation path ([#812](https://github.com/nandohdc/bloodtrail/issues/812)) ([b288ed4](https://github.com/nandohdc/bloodtrail/commit/b288ed432dc73c328ab1fb3daf3f271406b4c720))
* **sdk-node:** describe schema-failure rebuilding without internal names ([#811](https://github.com/nandohdc/bloodtrail/issues/811)) ([fa3a728](https://github.com/nandohdc/bloodtrail/commit/fa3a7284b368c430c232375f6e9f387f35be2518))
* **sdk-node:** document and prove installing the kit into an own service ([#766](https://github.com/nandohdc/bloodtrail/issues/766)) ([9bb0d38](https://github.com/nandohdc/bloodtrail/commit/9bb0d3833a641a811e2f249cd529c895d75202b2))
* **sdk-node:** document and prove installing the kit into an own service ([#766](https://github.com/nandohdc/bloodtrail/issues/766)) ([d064df3](https://github.com/nandohdc/bloodtrail/commit/d064df30c483d39caaebc9e85c1976afa370c150))
* **sdk-node:** document durability-only redelivery through a reconciling commit gate ([#870](https://github.com/nandohdc/bloodtrail/issues/870)) ([be1ebd6](https://github.com/nandohdc/bloodtrail/commit/be1ebd6e6311406bb4755a00a2fc61fe62816e2f))
* **sdk-node:** document durability-only redelivery through a reconciling commit gate ([#870](https://github.com/nandohdc/bloodtrail/issues/870)) ([d487f9d](https://github.com/nandohdc/bloodtrail/commit/d487f9d76c80fade317117ff34e50cd25304e0a8))
* **sdk-node:** document qualified transaction outcomes and record freeze amendment ([#869](https://github.com/nandohdc/bloodtrail/issues/869)) ([04f6039](https://github.com/nandohdc/bloodtrail/commit/04f60390f857c314b8e12c8b464bee83a1d9a772))
* **sdk-node:** document the receiver's capacity answer ([#798](https://github.com/nandohdc/bloodtrail/issues/798)) ([c273271](https://github.com/nandohdc/bloodtrail/commit/c273271eaa582a0c5d50f99c4a4594e6df8f7dd9))
* **sdk-node:** document what the delivery shutdown deadline bounds ([#932](https://github.com/nandohdc/bloodtrail/issues/932)) ([5b19686](https://github.com/nandohdc/bloodtrail/commit/5b19686524a9cf6b7451078544b540ece6be9122))
* **sdk-node:** document what the delivery shutdown deadline bounds ([#932](https://github.com/nandohdc/bloodtrail/issues/932)) ([0867d49](https://github.com/nandohdc/bloodtrail/commit/0867d49f8e26bc51082575834a103cab06cce9b6))
* **sdk-node:** make the quickstart's path to a first accepted event explicit ([#756](https://github.com/nandohdc/bloodtrail/issues/756)) ([29dec87](https://github.com/nandohdc/bloodtrail/commit/29dec87aafeb60d54920b699066bcb3561aefb62))
* **sdk-node:** make the quickstart's path to a first accepted event explicit ([#756](https://github.com/nandohdc/bloodtrail/issues/756)) ([cbf78c2](https://github.com/nandohdc/bloodtrail/commit/cbf78c271aeb1ede560fd76d1b1eea08469d94d8))
* **sdk-node:** record what transaction-critical delivery claims ([#859](https://github.com/nandohdc/bloodtrail/issues/859), [#860](https://github.com/nandohdc/bloodtrail/issues/860)) ([9987b48](https://github.com/nandohdc/bloodtrail/commit/9987b485397bf1772d524071621ba619f5697d3c))
* **sdk-node:** state how delivery shutdown counts admissions ([#957](https://github.com/nandohdc/bloodtrail/issues/957), [#958](https://github.com/nandohdc/bloodtrail/issues/958)) ([cd17337](https://github.com/nandohdc/bloodtrail/commit/cd17337b770dadd8a773a2fcc747c734563a5d7b))
* **sdk-node:** use an anonymous actor in the quickstart's failed login ([#765](https://github.com/nandohdc/bloodtrail/issues/765)) ([6ed5c20](https://github.com/nandohdc/bloodtrail/commit/6ed5c20bb10934f268549d9a53b9509c08a097ab))
* **sdk-node:** use an anonymous actor in the quickstart's failed login ([#765](https://github.com/nandohdc/bloodtrail/issues/765)) ([e2ddf52](https://github.com/nandohdc/bloodtrail/commit/e2ddf523a0f30ea131db624472efe06c9799b6b8))

## [0.21.0](https://github.com/nandohdc/bloodtrail/compare/v0.20.0...v0.21.0) (2026-09-29)


### Added

* **governance:** enforce normative precedence lifecycle ([#533](https://github.com/nandohdc/bloodtrail/issues/533)) ([28a1b75](https://github.com/nandohdc/bloodtrail/commit/28a1b754c8f36544e9ae75536701cfca3b4c083a))
* **governance:** extend change-authorization schema for sequential supersession ([#541](https://github.com/nandohdc/bloodtrail/issues/541)) ([d3df67e](https://github.com/nandohdc/bloodtrail/commit/d3df67e4d3129728dbd0cb41d39ae9316d9ec31e))
* **governance:** implement CB-018 debt retirement mechanism ([#533](https://github.com/nandohdc/bloodtrail/issues/533)) ([d749dc8](https://github.com/nandohdc/bloodtrail/commit/d749dc89bb606cf58e07cbba614b72124651fa42))
* **governance:** implement core sequential authorization graph traversal and invariants ([#541](https://github.com/nandohdc/bloodtrail/issues/541)) ([3c704a2](https://github.com/nandohdc/bloodtrail/commit/3c704a23afa4ebf614bb1e49a2cadf17c420cd03))
* **governance:** implement normative precedence revision 3 ([#533](https://github.com/nandohdc/bloodtrail/issues/533)) ([778640b](https://github.com/nandohdc/bloodtrail/commit/778640b2a50d6476fcb28866af120cbb83a538aa))
* **governance:** integrate sequential authorization discovery and interval scope attribution ([#541](https://github.com/nandohdc/bloodtrail/issues/541)) ([a18e004](https://github.com/nandohdc/bloodtrail/commit/a18e004a89d882f2167b58990969b44f4f30f98d))
* **sdk-node:** add per-request context, auth failure, and authz denial example ([#596](https://github.com/nandohdc/bloodtrail/issues/596)) ([b185d4f](https://github.com/nandohdc/bloodtrail/commit/b185d4fc18f914447a7d380bab32fa3757877212))
* **sdk-node:** add sensitive resource view and committed modification example ([#597](https://github.com/nandohdc/bloodtrail/issues/597)) ([5ee6dee](https://github.com/nandohdc/bloodtrail/commit/5ee6deeed7f46721c8325293064c5e13aa19458f))
* **sdk-node:** add the HTTP audit sink, one byte-exact POST per event ([#589](https://github.com/nandohdc/bloodtrail/issues/589)) ([29f19c8](https://github.com/nandohdc/bloodtrail/commit/29f19c8d6e479f1eb939d07bd0c49f165e9f31b5)), closes [#575](https://github.com/nandohdc/bloodtrail/issues/575)
* **sdk-node:** build evaluation kit v0 with npm install check ([#593](https://github.com/nandohdc/bloodtrail/issues/593)) ([29596f6](https://github.com/nandohdc/bloodtrail/commit/29596f618dc6a27b40f899a84cd75996342a2b64))
* **sdk-node:** deliver first event over HTTP from evaluation kit ([#594](https://github.com/nandohdc/bloodtrail/issues/594)) ([6ab3d07](https://github.com/nandohdc/bloodtrail/commit/6ab3d07cd583b46a54995af48cf416ad0e7c67b4))
* **sdk-node:** flush waits for in-flight sends, and shutdown closes the HTTP sink ([#591](https://github.com/nandohdc/bloodtrail/issues/591)) ([6c9018d](https://github.com/nandohdc/bloodtrail/commit/6c9018d2bd7638f3e6a707da06c96c60c8a2cad1)), closes [#575](https://github.com/nandohdc/bloodtrail/issues/575)
* **sdk-node:** kit identity and completeness verification ([#604](https://github.com/nandohdc/bloodtrail/issues/604)) ([0236540](https://github.com/nandohdc/bloodtrail/commit/023654051ca9a79c3b8f7651b99dae12fedff2cc))
* **sdk-node:** split sink rejections from failures, and add onOutcome ([#590](https://github.com/nandohdc/bloodtrail/issues/590)) ([6bdc83e](https://github.com/nandohdc/bloodtrail/commit/6bdc83e774a1f5f0d21f06773626174d598895fa)), closes [#575](https://github.com/nandohdc/bloodtrail/issues/575)
* **sdk-node:** support pnpm and verify single core copy in evaluation kit ([#599](https://github.com/nandohdc/bloodtrail/issues/599)) ([5862db9](https://github.com/nandohdc/bloodtrail/commit/5862db97ecdf656ce8ef59c086d73abf4aeef514))
* **sdk-node:** verify consumer compatibility with TypeScript 6 and 7 ([#600](https://github.com/nandohdc/bloodtrail/issues/600)) ([ddfe541](https://github.com/nandohdc/bloodtrail/commit/ddfe541396b6e48be64f1febcc2acf2140fca5a1))


### Fixed

* **delivery:** keep delivery attempts out of the canonical event ([#577](https://github.com/nandohdc/bloodtrail/issues/577)) ([1d21ac9](https://github.com/nandohdc/bloodtrail/commit/1d21ac9d4da7662cdc531dd481fa66570e2bf2cd))
* **governance:** bind active deltas to authorization ([#533](https://github.com/nandohdc/bloodtrail/issues/533)) ([c218b78](https://github.com/nandohdc/bloodtrail/commit/c218b78843b9ea10030f25c18c4f774ec38c2861))
* **governance:** bind apply scope and change-owned review freshness ([#533](https://github.com/nandohdc/bloodtrail/issues/533)) ([174d52b](https://github.com/nandohdc/bloodtrail/commit/174d52bcd86b84fa45358bff9beb0f5316c22913))
* **governance:** refine sequential discovery filtering and delta inheritance ([#541](https://github.com/nandohdc/bloodtrail/issues/541)) ([ca204e2](https://github.com/nandohdc/bloodtrail/commit/ca204e203e5b4798b00dde8131fcfa3d6e43a28e))
* **governance:** scope precedence evidence to the governed change ([#533](https://github.com/nandohdc/bloodtrail/issues/533)) ([24c05e5](https://github.com/nandohdc/bloodtrail/commit/24c05e5199fbc15eb92578169b43d431b1da3c05))
* **scripts:** harden release changelog de-duplication and enforce in CI ([#642](https://github.com/nandohdc/bloodtrail/issues/642)) ([72bf907](https://github.com/nandohdc/bloodtrail/commit/72bf907a6e4cd1b65df528de11355d4b307031c3))
* **sdk-core:** make authoritativeTenant's input type encode its scope rule ([#582](https://github.com/nandohdc/bloodtrail/issues/582)) ([722a628](https://github.com/nandohdc/bloodtrail/commit/722a6285b563a40425a47049278090a11023d520)), closes [#575](https://github.com/nandohdc/bloodtrail/issues/575)
* **test:** isolate release changelog check test from ambient working directory version ([#646](https://github.com/nandohdc/bloodtrail/issues/646)) ([06222e4](https://github.com/nandohdc/bloodtrail/commit/06222e4cc5c03a2f1e4f9b0c9f8a4af5d61e6456))
* **test:** remove unused imports in governance test suites ([#542](https://github.com/nandohdc/bloodtrail/issues/542)) ([3de27bf](https://github.com/nandohdc/bloodtrail/commit/3de27bff9b4b947ff6ab6c1b2a82e61786b70d50))


### Documentation

* **adr:** record ADR-0013 DAG-based sequential authorization lifecycle ([#542](https://github.com/nandohdc/bloodtrail/issues/542)) ([95c3308](https://github.com/nandohdc/bloodtrail/commit/95c3308ce979d54ddb927e51f8b94729a1603f9a))
* correct node binding core and root READMEs ([#601](https://github.com/nandohdc/bloodtrail/issues/601)) ([4f65380](https://github.com/nandohdc/bloodtrail/commit/4f6538096f433b6c8ca72e82a5b05a0260040edd))
* **governance:** authorize cb-001 revision 2 apply ([6eecbed](https://github.com/nandohdc/bloodtrail/commit/6eecbedd774d2d91426877a12e7a2476e85c0e17))
* **governance:** authorize CB-001 revision 3 apply ([#533](https://github.com/nandohdc/bloodtrail/issues/533)) ([e417de5](https://github.com/nandohdc/bloodtrail/commit/e417de5bb96a30ef64a9f6d0145ef840a06bc820))
* **governance:** authorize CB-018 post-T3 test fixture repair ([#541](https://github.com/nandohdc/bloodtrail/issues/541)) ([fc1d17f](https://github.com/nandohdc/bloodtrail/commit/fc1d17ffaef0c88b7672f9eba89aadcfdf12019e))
* **governance:** authorize CB-018 r3 debt resolution ([#533](https://github.com/nandohdc/bloodtrail/issues/533)) ([ad62920](https://github.com/nandohdc/bloodtrail/commit/ad62920ab256e39676454a8a8df1afd87e882cb1))
* **governance:** authorize CB-018 r3 implementation ([#533](https://github.com/nandohdc/bloodtrail/issues/533)) ([63d635c](https://github.com/nandohdc/bloodtrail/commit/63d635cdd07a7c58f7d6bbdbaae661c4f421273d))
* **governance:** point to the signed CB-018 Option A restoration authority ([#544](https://github.com/nandohdc/bloodtrail/issues/544)) ([7f5aef2](https://github.com/nandohdc/bloodtrail/commit/7f5aef21c3f33343d4094143b95dc1e2eb87083c))
* **governance:** register schema compatibility test in sequential authorization assessment ([#542](https://github.com/nandohdc/bloodtrail/issues/542)) ([c2b9c9c](https://github.com/nandohdc/bloodtrail/commit/c2b9c9cd9719c1324bb425890ff5f5545f698a84))
* **governance:** restore the frozen R5 assessment pair (CB-018 Option A gamma, [#544](https://github.com/nandohdc/bloodtrail/issues/544)) ([68e8e12](https://github.com/nandohdc/bloodtrail/commit/68e8e120d2919a17c8cf966e99a3ef6977b97840))
* **governance:** select CB-018 r3 implementation authority ([#533](https://github.com/nandohdc/bloodtrail/issues/533)) ([88540ac](https://github.com/nandohdc/bloodtrail/commit/88540acb563f7416216a055510bf0dc3f999028c))
* **governance:** synthesize CB-018 cumulative review evidence and PR description ([#542](https://github.com/nandohdc/bloodtrail/issues/542)) ([38b8613](https://github.com/nandohdc/bloodtrail/commit/38b8613cf3582b8eadaaa8a6a81e772a6a9b75c3))
* **openspec:** amend evaluation authorization to authorize evaluators ([#605](https://github.com/nandohdc/bloodtrail/issues/605)) ([b2234a7](https://github.com/nandohdc/bloodtrail/commit/b2234a7c5355d1947422deeed5d9a86ec2871a56))
* **openspec:** archive add-sdk-node-http-audit-sink ([#607](https://github.com/nandohdc/bloodtrail/issues/607)) ([7285e10](https://github.com/nandohdc/bloodtrail/commit/7285e10208d6b4ec7415f7270426f924a433d6ff))
* **openspec:** archive deliver-sdk-evaluation-alpha ([#607](https://github.com/nandohdc/bloodtrail/issues/607)) ([85851a2](https://github.com/nandohdc/bloodtrail/commit/85851a2dda29c3589f353b5d0eeb1df6827292a9))
* **openspec:** archive fix-release-changelog-dedup-fails-open ([#642](https://github.com/nandohdc/bloodtrail/issues/642)) ([0895709](https://github.com/nandohdc/bloodtrail/commit/0895709f0391ead3e3bb2d77ab69162ea979f0a4))
* **openspec:** archive isolate-release-changelog-check-test ([#646](https://github.com/nandohdc/bloodtrail/issues/646)) ([3568d54](https://github.com/nandohdc/bloodtrail/commit/3568d54c904564920af6c0e4b290c05225abd150))
* **openspec:** archive separate-delivery-attempts-from-re-executions ([#577](https://github.com/nandohdc/bloodtrail/issues/577)) ([e882911](https://github.com/nandohdc/bloodtrail/commit/e882911da5bd350ca9658d1eae6620b205aa7226))
* **openspec:** authorize assessment scope ([ec5c3a8](https://github.com/nandohdc/bloodtrail/commit/ec5c3a880341f9fd55f11a74583fba53e90d2aa4))
* **openspec:** authorize CB-001 revision apply ([#533](https://github.com/nandohdc/bloodtrail/issues/533)) ([6d1273d](https://github.com/nandohdc/bloodtrail/commit/6d1273d03c33e5b8e7ce59924424f9d1cf2b3a53))
* **openspec:** authorize deepscan code-health cleanup ([#533](https://github.com/nandohdc/bloodtrail/issues/533)) ([eb90dd6](https://github.com/nandohdc/bloodtrail/commit/eb90dd6cae0bdd0e957a57f362c03e47160db26b))
* **openspec:** authorize review-record ownership association correction ([#533](https://github.com/nandohdc/bloodtrail/issues/533)) ([ae897b8](https://github.com/nandohdc/bloodtrail/commit/ae897b85db01eb05b82992e89e780c2b7dfafd11))
* **openspec:** correct CB-018 verification sequence ([#533](https://github.com/nandohdc/bloodtrail/issues/533)) ([0be610e](https://github.com/nandohdc/bloodtrail/commit/0be610efe856a9ab67db3638dc307ec15ed5f5de))
* **openspec:** fold add-sdk-node-http-audit-sink into canonical specs ([#606](https://github.com/nandohdc/bloodtrail/issues/606)) ([47aa95e](https://github.com/nandohdc/bloodtrail/commit/47aa95eb21242a1baf9e31b64a4f2d83ef5526fa))
* **openspec:** fold deliver-sdk-evaluation-alpha into canonical specs ([#606](https://github.com/nandohdc/bloodtrail/issues/606)) ([9464866](https://github.com/nandohdc/bloodtrail/commit/9464866f377d28dde9276b8abb17cd0024c79a6a))
* **openspec:** fold separate-delivery-attempts-from-re-executions into canonical specs ([#577](https://github.com/nandohdc/bloodtrail/issues/577)) ([76c1aba](https://github.com/nandohdc/bloodtrail/commit/76c1aba412b733fed44dd90d6904f9144174faee))
* **openspec:** freeze normative precedence revision 3 proposal ([#533](https://github.com/nandohdc/bloodtrail/issues/533)) ([5a49572](https://github.com/nandohdc/bloodtrail/commit/5a4957255f2e4830ceb15b38764e6bdb9824cae9))
* **openspec:** narrow the evaluation alpha umbrella and authorize no evaluator yet ([#578](https://github.com/nandohdc/bloodtrail/issues/578)) ([bbc4e8a](https://github.com/nandohdc/bloodtrail/commit/bbc4e8a196ce75c0b7f23cd5b3fd4f5cc2c448b3)), closes [#575](https://github.com/nandohdc/bloodtrail/issues/575)
* **openspec:** normalize precedence deltas ([#533](https://github.com/nandohdc/bloodtrail/issues/533)) ([f6813dd](https://github.com/nandohdc/bloodtrail/commit/f6813dd0893214c631894940d98b681d8fe81aba))
* **openspec:** own governance-core registration path ([#533](https://github.com/nandohdc/bloodtrail/issues/533)) ([cd2a56e](https://github.com/nandohdc/bloodtrail/commit/cd2a56e3f8493a18a7ee1091b557c2f86f8501ad))
* **openspec:** own the review record registration path ([#533](https://github.com/nandohdc/bloodtrail/issues/533)) ([3c6b472](https://github.com/nandohdc/bloodtrail/commit/3c6b4729537065a88cd7d0e049651f158dfbd6eb))
* **openspec:** propose fix-release-changelog-dedup-fails-open ([#642](https://github.com/nandohdc/bloodtrail/issues/642)) ([93ad99f](https://github.com/nandohdc/bloodtrail/commit/93ad99f393afebb09f735888dc74afca3b4282ca))
* **openspec:** propose isolate-release-changelog-check-test ([#646](https://github.com/nandohdc/bloodtrail/issues/646)) ([8a6d77c](https://github.com/nandohdc/bloodtrail/commit/8a6d77cd831e669fec522bb464c676e18cec01cb))
* **openspec:** propose normative precedence lifecycle ([#533](https://github.com/nandohdc/bloodtrail/issues/533)) ([6fabafd](https://github.com/nandohdc/bloodtrail/commit/6fabafddcb1d7825562ba36eb8d26bad28d284aa))
* **openspec:** propose separating delivery attempts from re-executions ([#577](https://github.com/nandohdc/bloodtrail/issues/577)) ([85f3aab](https://github.com/nandohdc/bloodtrail/commit/85f3aabedae11ed0793d70fbb523681ca4c6ae4a))
* **openspec:** propose sequential authorization lifecycle correction ([#539](https://github.com/nandohdc/bloodtrail/issues/539)) ([5fbb22e](https://github.com/nandohdc/bloodtrail/commit/5fbb22e88db2094c871648f3d961e767c87078fe))
* **openspec:** propose the HTTP audit sink as its own transport change ([#578](https://github.com/nandohdc/bloodtrail/issues/578)) ([24d3ca1](https://github.com/nandohdc/bloodtrail/commit/24d3ca1b440ae200570c21f7ad79c8bd4c13a623)), closes [#575](https://github.com/nandohdc/bloodtrail/issues/575)
* **openspec:** propose the SDK evaluation alpha umbrella change ([#578](https://github.com/nandohdc/bloodtrail/issues/578)) ([ffc732b](https://github.com/nandohdc/bloodtrail/commit/ffc732bb53a4ac608f1e423dfb9150ac56f93ff9)), closes [#575](https://github.com/nandohdc/bloodtrail/issues/575)
* **openspec:** record project-owner review decision ([#533](https://github.com/nandohdc/bloodtrail/issues/533)) ([a21a1ff](https://github.com/nandohdc/bloodtrail/commit/a21a1ffdaac8fa734ed0dbf1625e10fc1213302f))
* **openspec:** record project-owner review decision ([#533](https://github.com/nandohdc/bloodtrail/issues/533)) ([be6eaf4](https://github.com/nandohdc/bloodtrail/commit/be6eaf4001f6b8e7a6ba671f52a0a96392e37a19))
* **openspec:** record project-owner review decision ([#533](https://github.com/nandohdc/bloodtrail/issues/533)) ([81c18fb](https://github.com/nandohdc/bloodtrail/commit/81c18fbba742ec752a24063ecd837b2a7d82572a))
* **openspec:** revise precedence governance plan ([e1ffc1a](https://github.com/nandohdc/bloodtrail/commit/e1ffc1a74a89ea42c555b3dedf9803d736a7153f))
* **sdk-node:** add evaluation guide, questionnaire, and seeded invalid-call exercise ([#603](https://github.com/nandohdc/bloodtrail/issues/603)) ([53d36cc](https://github.com/nandohdc/bloodtrail/commit/53d36cca799325f47cb4b050db96af3cb4cdc331))
* **sdk-node:** add privacy guidance, supported-versus-planned table, and known issues ([#602](https://github.com/nandohdc/bloodtrail/issues/602)) ([6b7ac88](https://github.com/nandohdc/bloodtrail/commit/6b7ac88b97c1cac7266dbc518a8d111cf769d146))
* **sdk-node:** add quickstart v1 and doc code block type-checking ([#595](https://github.com/nandohdc/bloodtrail/issues/595)) ([1b05801](https://github.com/nandohdc/bloodtrail/commit/1b05801dcc3f42864cdff26a58ef792b897795d3))
* **sdk-node:** complete the error catalog with the remaining 19 contract codes ([#584](https://github.com/nandohdc/bloodtrail/issues/584)) ([a25003c](https://github.com/nandohdc/bloodtrail/commit/a25003cb0d51440106899126101059a78a2ee2c8)), closes [#575](https://github.com/nandohdc/bloodtrail/issues/575)
* **sdk-node:** document wire protocol and verify failure paths against peer ([#598](https://github.com/nandohdc/bloodtrail/issues/598)) ([29affad](https://github.com/nandohdc/bloodtrail/commit/29affad1749af3de02e34d64863409651560b60f))
* **sdk-node:** start the error catalog with every SDK code and 12 contract codes ([#583](https://github.com/nandohdc/bloodtrail/issues/583)) ([a57233c](https://github.com/nandohdc/bloodtrail/commit/a57233c8a70af85876fd9899602e6ba82ca420ae)), closes [#575](https://github.com/nandohdc/bloodtrail/issues/575)
* **specs:** fold fix-release-changelog-dedup-fails-open into release-versioning-tag-model ([#642](https://github.com/nandohdc/bloodtrail/issues/642)) ([f3ea235](https://github.com/nandohdc/bloodtrail/commit/f3ea235b99dc87ee7effae4504dfe1722a96bc68))

## [0.20.0](https://github.com/nandohdc/bloodtrail/compare/v0.19.0...v0.20.0) (2026-09-12)


### Added

* **ci:** record runner shape diagnostics in sdk workflow ([#306](https://github.com/nandohdc/bloodtrail/issues/306)) ([7783553](https://github.com/nandohdc/bloodtrail/commit/778355371fef7b681dfd7009f470ee458efefdcb))


### Documentation

* **openspec:** archive record-runner-shape-diagnostics ([#306](https://github.com/nandohdc/bloodtrail/issues/306)) ([c2d1cad](https://github.com/nandohdc/bloodtrail/commit/c2d1cad8f0dc262f84eac015e5c826a850edcb22))
* **openspec:** propose record-runner-shape-diagnostics ([#306](https://github.com/nandohdc/bloodtrail/issues/306)) ([1bc62f8](https://github.com/nandohdc/bloodtrail/commit/1bc62f855253a5b839767ad02fa4ca03f787e578))

## [0.19.0](https://github.com/nandohdc/bloodtrail/compare/v0.18.0...v0.19.0) (2026-09-12)


### Added

* **ci:** deduplicate release please changelog entries ([#471](https://github.com/nandohdc/bloodtrail/issues/471)) ([ad7e4ab](https://github.com/nandohdc/bloodtrail/commit/ad7e4ab3495a11d75c8f248646b0c2c346677a1b))


### Documentation

* **archive:** archive completed change deduplicate-release-changelog ([#471](https://github.com/nandohdc/bloodtrail/issues/471)) ([630e4f2](https://github.com/nandohdc/bloodtrail/commit/630e4f2d439437c56e6e40873739a66359f6446e))
* **openspec:** archive revise-mode-a-envelope-size-budget ([#498](https://github.com/nandohdc/bloodtrail/issues/498)) ([9897d54](https://github.com/nandohdc/bloodtrail/commit/9897d5461e050592112a33d570dc014ac7f7ab30))
* **openspec:** fold revise-mode-a-envelope-size-budget ([#498](https://github.com/nandohdc/bloodtrail/issues/498)) ([4c036da](https://github.com/nandohdc/bloodtrail/commit/4c036dafc8284999334a903f435416be326dfb5b))
* **openspec:** propose deduplicating release changelog entries ([#471](https://github.com/nandohdc/bloodtrail/issues/471)) ([0050da9](https://github.com/nandohdc/bloodtrail/commit/0050da9c073b483e6c8364e276a9fd3a94c1a812))
* **openspec:** propose revise-mode-a-envelope-size-budget ([#498](https://github.com/nandohdc/bloodtrail/issues/498)) ([efda512](https://github.com/nandohdc/bloodtrail/commit/efda51236e7ccfc2d57a8f17bb1e825b1d8eb917))
* **specs:** fold deduplicate-release-changelog requirement into release-versioning-tag-model ([#471](https://github.com/nandohdc/bloodtrail/issues/471)) ([4285bcb](https://github.com/nandohdc/bloodtrail/commit/4285bcbbaa5bd4c4ad12cc5ceb3db6498dc84edb))

## [0.18.0](https://github.com/nandohdc/bloodtrail/compare/v0.17.7...v0.18.0) (2026-09-12)


### ⚠ BREAKING CHANGES

* **contract:** contract 1.1.0 events carrying risk without complete, floor-consistent provenance are invalid under 2.0.0, and the SDK candidates reject contract version 1.1.0 before readiness.

### Added

* **client-evidence:** define ClientEvidenceEnvelope v1 schema and fixtures ([#123](https://github.com/nandohdc/bloodtrail/issues/123)) ([cbd45d4](https://github.com/nandohdc/bloodtrail/commit/cbd45d4747cb69e73641dc71c0c14b3cdf655b81))
* **client-evidence:** implement browser evidence SDK package ([#124](https://github.com/nandohdc/bloodtrail/issues/124)) ([ff636f0](https://github.com/nandohdc/bloodtrail/commit/ff636f0ce76239d7ff28a14adaa293066d1c0208))
* **collector:** add the fail-closed client-evidence envelope stage ([#126](https://github.com/nandohdc/bloodtrail/issues/126)) ([b1caaa1](https://github.com/nandohdc/bloodtrail/commit/b1caaa11ba281eff6beaad81cad80d8814369b0f))
* **collector:** map admitted client evidence without fabricating server evidence ([#127](https://github.com/nandohdc/bloodtrail/issues/127)) ([3213b7a](https://github.com/nandohdc/bloodtrail/commit/3213b7a5e31c4ee1364cca4ebf7b940583d440b9))
* **collector:** persist admitted events through node:sqlite storage ([#115](https://github.com/nandohdc/bloodtrail/issues/115)) ([77d1fd4](https://github.com/nandohdc/bloodtrail/commit/77d1fd4f6e2a2d7889ce2a2f6db9045ff6065652))
* **contract:** add the bounded client-evidence reference in contract 2.1.0 ([#125](https://github.com/nandohdc/bloodtrail/issues/125)) ([74ccbcf](https://github.com/nandohdc/bloodtrail/commit/74ccbcfd26a28c91fe6f98f8a066c8b25b883a3e))
* **contract:** enforce derived-field trust floors in contract 2.0.0 ([#96](https://github.com/nandohdc/bloodtrail/issues/96)) ([183c93e](https://github.com/nandohdc/bloodtrail/commit/183c93e55c45b607ac39a76bdf2797701e97750e))
* **sdk-node:** add the governed fetch delivery adapter ([#113](https://github.com/nandohdc/bloodtrail/issues/113)) ([a63668d](https://github.com/nandohdc/bloodtrail/commit/a63668d26510c62bf9b6eb336f6a22aef0b87355))


### Fixed

* **client-evidence:** clean up redundant modifiers and useless constructors for Sonar ([#124](https://github.com/nandohdc/bloodtrail/issues/124)) ([07266a1](https://github.com/nandohdc/bloodtrail/commit/07266a1445929c526ef31b015962054e923eda49))
* **client-evidence:** eliminate nested conditionals in check-scope script ([#124](https://github.com/nandohdc/bloodtrail/issues/124)) ([4113580](https://github.com/nandohdc/bloodtrail/commit/41135808f4cecab9e7b6f3e1c93ba38b87cacdc3))
* **client-evidence:** eliminate non-null assertions and update manifest count assertion ([#124](https://github.com/nandohdc/bloodtrail/issues/124)) ([43fe97c](https://github.com/nandohdc/bloodtrail/commit/43fe97ccf9d988121bcb6d819c013116a5b74c4a))
* **client-evidence:** reject a payload that parses to null with a code ([#126](https://github.com/nandohdc/bloodtrail/issues/126)) ([6d10218](https://github.com/nandohdc/bloodtrail/commit/6d10218f89282808f2bca43e1e216a1dd623ded4))
* **client-evidence:** resolve Sonar issues in export checks and packaging verification ([#124](https://github.com/nandohdc/bloodtrail/issues/124)) ([b7aa48e](https://github.com/nandohdc/bloodtrail/commit/b7aa48e31acc3e2c72b0b2468f110c250c66d5b2))
* **collector:** let the storage port decide duplicates when storage is configured ([#478](https://github.com/nandohdc/bloodtrail/issues/478)) ([#482](https://github.com/nandohdc/bloodtrail/issues/482)) ([93e4f49](https://github.com/nandohdc/bloodtrail/commit/93e4f490b733ab17d7375df2b4c67be9e0eda6e9))
* **collector:** resolve Sonar S7778 and S6959 in envelope ingress ([#126](https://github.com/nandohdc/bloodtrail/issues/126)) ([ad03697](https://github.com/nandohdc/bloodtrail/commit/ad0369700fed3126bb2ea0bcd1be651ab73a1ccb))
* **governance:** advance the CRA contract pin to 2.0.0 ([#96](https://github.com/nandohdc/bloodtrail/issues/96)) ([9962caa](https://github.com/nandohdc/bloodtrail/commit/9962caaa52efe4c52154196021ac1a3eb4ef7fd8))
* **governance:** advance the CRA contract pin to 2.1.0 ([#125](https://github.com/nandohdc/bloodtrail/issues/125), [#426](https://github.com/nandohdc/bloodtrail/issues/426)) ([795f4c8](https://github.com/nandohdc/bloodtrail/commit/795f4c88f402e63e9d2a00e7d56abe8675b0aeb5))
* **governance:** assert the release version table against the manifests ([#462](https://github.com/nandohdc/bloodtrail/issues/462)) ([1aec2f5](https://github.com/nandohdc/bloodtrail/commit/1aec2f54f0b8c7f77603ab467e8047650d7dda23))
* **governance:** rebind the contract baseline to the fold commit ([#96](https://github.com/nandohdc/bloodtrail/issues/96)) ([3c16130](https://github.com/nandohdc/bloodtrail/commit/3c16130b6f531adc5dc52927c3e4e48ad6a6c45b))
* **governance:** update contract-reuse record to 2.0.0 ([#96](https://github.com/nandohdc/bloodtrail/issues/96)) ([8e6e7f4](https://github.com/nandohdc/bloodtrail/commit/8e6e7f4affeddfe15a0d0dee6d11c245d22ac11c))
* **sdk:** distinguish timed-out mutation builds from compile failures ([#464](https://github.com/nandohdc/bloodtrail/issues/464)) ([1971b29](https://github.com/nandohdc/bloodtrail/commit/1971b2934ebdb3c2e2eb9944cf20905da98aa2dd))


### Documentation

* **openspec:** archive the add-client-evidence-capability change ([#132](https://github.com/nandohdc/bloodtrail/issues/132)) ([e77bcb5](https://github.com/nandohdc/bloodtrail/commit/e77bcb5e9b3efadb215c58e79d7414963632f9fe))
* **openspec:** archive the assert-the-release-version-table change ([#462](https://github.com/nandohdc/bloodtrail/issues/462)) ([f8a1930](https://github.com/nandohdc/bloodtrail/commit/f8a1930129ef51a0e23bb240c141a3e7eb667cf8))
* **openspec:** archive the collector storage adapter change ([#115](https://github.com/nandohdc/bloodtrail/issues/115)) ([b3c0f5a](https://github.com/nandohdc/bloodtrail/commit/b3c0f5a25b9cb38fb678947d6b44a6ce12346aa8))
* **openspec:** archive the distinguish-mutation-build-timeouts change ([#464](https://github.com/nandohdc/bloodtrail/issues/464)) ([af7a02b](https://github.com/nandohdc/bloodtrail/commit/af7a02b7eba856e2a4447f9926e79d2367fc0bd1))
* **openspec:** archive the enforce-derived-field-trust-floors change ([#96](https://github.com/nandohdc/bloodtrail/issues/96)) ([f47f857](https://github.com/nandohdc/bloodtrail/commit/f47f85785a4b0f482e5d8c6a7555e10b266430cc))
* **openspec:** archive the fetch delivery adapter change ([#113](https://github.com/nandohdc/bloodtrail/issues/113)) ([a5e167c](https://github.com/nandohdc/bloodtrail/commit/a5e167cdcf42f3d491ff04b1e3f521c0aaa352c8))
* **openspec:** archive the non-production delivery pilot ([#116](https://github.com/nandohdc/bloodtrail/issues/116)) ([e9d31f4](https://github.com/nandohdc/bloodtrail/commit/e9d31f4cf14dd856a12c98be55625e1bc73458bb))
* **openspec:** archive the storage-backed deduplication change ([#478](https://github.com/nandohdc/bloodtrail/issues/478)) ([165a52e](https://github.com/nandohdc/bloodtrail/commit/165a52e5b65fd615d738ef357c3238d123d96ec9))
* **openspec:** authorize and run the non-production delivery pilot ([#116](https://github.com/nandohdc/bloodtrail/issues/116)) ([ed52313](https://github.com/nandohdc/bloodtrail/commit/ed5231323ae93f7d1af39e8036be7bc2feec3654))
* **openspec:** fold assert-the-release-version-table into canonical specs ([#462](https://github.com/nandohdc/bloodtrail/issues/462)) ([841f942](https://github.com/nandohdc/bloodtrail/commit/841f94298cdd67b45c3a2669fc9e982a052c09ab))
* **openspec:** fold client-evidence capability into main specs ([#132](https://github.com/nandohdc/bloodtrail/issues/132)) ([b787a4c](https://github.com/nandohdc/bloodtrail/commit/b787a4c0078e6423ed8373c49c55ae9ecf9350df))
* **openspec:** fold derived-field trust floors into canonical specs ([#96](https://github.com/nandohdc/bloodtrail/issues/96)) ([b0bc218](https://github.com/nandohdc/bloodtrail/commit/b0bc2182668c488dd9997c43a0fa93f68ee32224))
* **openspec:** fold fetch delivery adapter requirements into sdk-node spec ([#113](https://github.com/nandohdc/bloodtrail/issues/113)) ([dd26ac3](https://github.com/nandohdc/bloodtrail/commit/dd26ac3eb47868a8eae2c025bfa0929830d97e39))
* **openspec:** fold storage-backed collector deduplication into the collector spec ([#478](https://github.com/nandohdc/bloodtrail/issues/478)) ([d59c152](https://github.com/nandohdc/bloodtrail/commit/d59c152e06dc4c70320e4c2c2c6b4bfcb47d866c))
* **openspec:** fold the collector storage adapter into its capabilities ([#115](https://github.com/nandohdc/bloodtrail/issues/115)) ([e60d388](https://github.com/nandohdc/bloodtrail/commit/e60d388fee2e944b3fda0cf304305656c1628cb2))
* **openspec:** own the Mode B decision and proof-of-concept harness paths ([#128](https://github.com/nandohdc/bloodtrail/issues/128), [#129](https://github.com/nandohdc/bloodtrail/issues/129)) ([298dbef](https://github.com/nandohdc/bloodtrail/commit/298dbef046d9ebfcef1a35c20be20cc67d858eff))
* **openspec:** propose asserting the release version table ([#462](https://github.com/nandohdc/bloodtrail/issues/462)) ([1571657](https://github.com/nandohdc/bloodtrail/commit/157165733977ae03280cd85ebf8380169895b3e3))
* **openspec:** propose distinguishing mutation build timeouts ([#464](https://github.com/nandohdc/bloodtrail/issues/464)) ([0f85b91](https://github.com/nandohdc/bloodtrail/commit/0f85b91ba21efbecf5280e289e58972390fc6550))
* **openspec:** propose enforcing derived-field trust floors ([#96](https://github.com/nandohdc/bloodtrail/issues/96)) ([dc93757](https://github.com/nandohdc/bloodtrail/commit/dc937576a62997ec9a7c1b11ccd3bdb24a9830e5))
* **openspec:** propose the client-evidence capability ([#120](https://github.com/nandohdc/bloodtrail/issues/120)) ([aac6958](https://github.com/nandohdc/bloodtrail/commit/aac6958931012559b6f4c9e10b7c729934e58840))
* **openspec:** propose the collector storage adapter ([#115](https://github.com/nandohdc/bloodtrail/issues/115)) ([9f712e0](https://github.com/nandohdc/bloodtrail/commit/9f712e0d7c3e3e9d0d393da27ec788999f7a223f))
* **openspec:** propose the governed fetch delivery adapter ([#113](https://github.com/nandohdc/bloodtrail/issues/113)) ([e16249e](https://github.com/nandohdc/bloodtrail/commit/e16249e5780d8d98b2b170d53ffa7366cb3e1df5))
* **openspec:** record canonical client correlation field decision ([#122](https://github.com/nandohdc/bloodtrail/issues/122)) ([b160ded](https://github.com/nandohdc/bloodtrail/commit/b160dedc1fa8570b0c77c8937af0d54a44a2cbee))
* **openspec:** record fold and CRA pin move in tasks ([#96](https://github.com/nandohdc/bloodtrail/issues/96)) ([99e1ced](https://github.com/nandohdc/bloodtrail/commit/99e1ced2b1222c91b5a6b7f6ac0db0bf556fedeb))
* **openspec:** record owner authorization for client-evidence implementation ([#121](https://github.com/nandohdc/bloodtrail/issues/121)) ([c78ebeb](https://github.com/nandohdc/bloodtrail/commit/c78ebeb20260ba44b0f81ec4aaff8845439f6292))
* **openspec:** record pilot run 2 after the deduplication fix ([#116](https://github.com/nandohdc/bloodtrail/issues/116)) ([02ab4bb](https://github.com/nandohdc/bloodtrail/commit/02ab4bbb5e71788a6d4dcfebfae6f8357b75061b))
* **openspec:** record the client-evidence envelope stage on task 7.1 ([#126](https://github.com/nandohdc/bloodtrail/issues/126)) ([004596d](https://github.com/nandohdc/bloodtrail/commit/004596d96e10b6a7e92fe06aa6a2c8b13456b19f))
* **openspec:** record the Mode B device-trust decision as NO-GO ([#129](https://github.com/nandohdc/bloodtrail/issues/129), [#130](https://github.com/nandohdc/bloodtrail/issues/130), [#131](https://github.com/nandohdc/bloodtrail/issues/131)) ([89102a2](https://github.com/nandohdc/bloodtrail/commit/89102a20689b12732ba43ecd74e4ca51b6edf76e))
* **openspec:** specify bounded client-evidence contract reference ([#125](https://github.com/nandohdc/bloodtrail/issues/125)) ([1a2685e](https://github.com/nandohdc/bloodtrail/commit/1a2685e2d29b3f2bc1613c0a7c227ecb20bbbdfd))

## [0.17.7](https://github.com/nandohdc/bloodtrail/compare/v0.17.6...v0.17.7) (2026-09-10)


### Fixed

* **ci:** hand the quality gate only records it can attribute ([#442](https://github.com/nandohdc/bloodtrail/issues/442)) ([10702d2](https://github.com/nandohdc/bloodtrail/commit/10702d2725395909f93d1c394647d6f3ed0a8189))
* **ci:** hand the quality gate only records it can attribute ([#442](https://github.com/nandohdc/bloodtrail/issues/442)) ([6e599a4](https://github.com/nandohdc/bloodtrail/commit/6e599a4955f71ab66236e3f1f749d8b1f3971a36))
* **governance:** assert contract version currency across every declared package ([#453](https://github.com/nandohdc/bloodtrail/issues/453)) ([616bea8](https://github.com/nandohdc/bloodtrail/commit/616bea8d5822f6517f6681599f2b78fc77f5d0c5))
* **governance:** assert contract version currency across every declared package ([#453](https://github.com/nandohdc/bloodtrail/issues/453)) ([0f382fe](https://github.com/nandohdc/bloodtrail/commit/0f382fed87a0cee7eb22b7a8de2882f5e00dfd1b))


### Documentation

* **openspec:** archive the contract version currency change ([#453](https://github.com/nandohdc/bloodtrail/issues/453)) ([710721f](https://github.com/nandohdc/bloodtrail/commit/710721f6153857d9ae00450813ef7e6af0c66218))
* **openspec:** archive the contract version currency change ([#453](https://github.com/nandohdc/bloodtrail/issues/453)) ([5c965d6](https://github.com/nandohdc/bloodtrail/commit/5c965d6664d082d0396ccd2d0e9093f460a4ec8b))
* **openspec:** archive the coverage report scope change ([#442](https://github.com/nandohdc/bloodtrail/issues/442)) ([c2bd4f6](https://github.com/nandohdc/bloodtrail/commit/c2bd4f674f8bfb7364b0a58f5265cd328c2e9c3d))
* **openspec:** archive the coverage report scope change ([#442](https://github.com/nandohdc/bloodtrail/issues/442)) ([7c83fc7](https://github.com/nandohdc/bloodtrail/commit/7c83fc7cb05dc510e5929679a50657d0f8ffc1cb))
* **openspec:** archive the sonar scope alignment change ([#452](https://github.com/nandohdc/bloodtrail/issues/452)) ([a9357a8](https://github.com/nandohdc/bloodtrail/commit/a9357a874314f27e7838411534cc596087369ee7))
* **openspec:** archive the sonar scope alignment change ([#452](https://github.com/nandohdc/bloodtrail/issues/452)) ([ecadff6](https://github.com/nandohdc/bloodtrail/commit/ecadff623215d4f5b95850b0d3bd555aac11d858))
* **openspec:** fold sonar scope topology requirement ([347fe09](https://github.com/nandohdc/bloodtrail/commit/347fe09c0a0ffb245ecaafa0b748a17ec168c9ec))
* **openspec:** fold sonar scope topology requirement ([#452](https://github.com/nandohdc/bloodtrail/issues/452)) ([866bc7d](https://github.com/nandohdc/bloodtrail/commit/866bc7d0437516af1ec18266a9a5bdd4710e9f3e))
* **openspec:** fold the contract version currency requirement ([#453](https://github.com/nandohdc/bloodtrail/issues/453)) ([7ca7374](https://github.com/nandohdc/bloodtrail/commit/7ca7374ca883daea7eb4df4eb97d82515b083178))
* **openspec:** fold the contract version currency requirement ([#453](https://github.com/nandohdc/bloodtrail/issues/453)) ([2be5ba9](https://github.com/nandohdc/bloodtrail/commit/2be5ba9e9cd14c3598ea3a242c95d0a2cf8c59fe))
* **openspec:** fold the coverage report scope requirement ([#442](https://github.com/nandohdc/bloodtrail/issues/442)) ([39a1559](https://github.com/nandohdc/bloodtrail/commit/39a155969363a71b3a2941830d0e6b6306327484))
* **openspec:** fold the coverage report scope requirement ([#442](https://github.com/nandohdc/bloodtrail/issues/442)) ([7e7b3d7](https://github.com/nandohdc/bloodtrail/commit/7e7b3d7a0aafc2fef63ffbd53e68daad1c4e1d02))
* **openspec:** propose asserting contract version currency ([#453](https://github.com/nandohdc/bloodtrail/issues/453)) ([497e20a](https://github.com/nandohdc/bloodtrail/commit/497e20a4bb8ed0856520f8c4393f44a38dfff768))
* **openspec:** propose asserting contract version currency ([#453](https://github.com/nandohdc/bloodtrail/issues/453)) ([a3b0b49](https://github.com/nandohdc/bloodtrail/commit/a3b0b49615178a12a8ad3e616f5207aa2bd4b533))
* **openspec:** propose restricting coverage reports to analysed components ([#442](https://github.com/nandohdc/bloodtrail/issues/442)) ([a8c94dd](https://github.com/nandohdc/bloodtrail/commit/a8c94dd5cdb5a886a8e5cb101ecfec9d48ef067d))
* **openspec:** propose restricting coverage reports to analysed components ([#442](https://github.com/nandohdc/bloodtrail/issues/442)) ([0511207](https://github.com/nandohdc/bloodtrail/commit/05112071e3dcfb2ac773ae82bc5a1c79a1905dcb))

## [0.17.6](https://github.com/nandohdc/bloodtrail/compare/v0.17.5...v0.17.6) (2026-09-10)


### Fixed

* **ci:** analyse every declared package, and assert that scope ([#452](https://github.com/nandohdc/bloodtrail/issues/452)) ([25caaf9](https://github.com/nandohdc/bloodtrail/commit/25caaf9da38c4bf13b2fe1ddc2c2b9a756906a40))
* **ci:** analyse every declared package, and assert that scope ([#452](https://github.com/nandohdc/bloodtrail/issues/452)) ([c551d3f](https://github.com/nandohdc/bloodtrail/commit/c551d3f1571d8af3533f0037632ed21a5d77ebe7))
* **ci:** eliminate remaining sonar regex findings ([#452](https://github.com/nandohdc/bloodtrail/issues/452)) ([9cb54f5](https://github.com/nandohdc/bloodtrail/commit/9cb54f5d68601f755bd3f123766b99819b2d7807))
* **ci:** resolve widened sonar findings ([#452](https://github.com/nandohdc/bloodtrail/issues/452)) ([38ffa25](https://github.com/nandohdc/bloodtrail/commit/38ffa25b8ed472bdfc7dd4026966f0df952af84c))

## [0.17.5](https://github.com/nandohdc/bloodtrail/compare/v0.17.4...v0.17.5) (2026-09-10)


### Documentation

* **openspec:** propose aligning the sonar scope with declared packages ([#452](https://github.com/nandohdc/bloodtrail/issues/452)) ([3fb9756](https://github.com/nandohdc/bloodtrail/commit/3fb9756c3956b30942cd996eb91bae9632748190))
* **openspec:** propose aligning the sonar scope with declared packages ([#452](https://github.com/nandohdc/bloodtrail/issues/452)) ([b124f2c](https://github.com/nandohdc/bloodtrail/commit/b124f2cbe0297176e1b0064cc83456fd0ebb4d97))

## [0.17.4](https://github.com/nandohdc/bloodtrail/compare/v0.17.3...v0.17.4) (2026-09-10)


### Fixed

* **ci:** assert what the command surface claims about itself ([#444](https://github.com/nandohdc/bloodtrail/issues/444)) ([2bc16c6](https://github.com/nandohdc/bloodtrail/commit/2bc16c65cdc89bccccdde9a751d106e45115bea3))


### Documentation

* **openspec:** archive the ci-topology cost and package change ([#444](https://github.com/nandohdc/bloodtrail/issues/444)) ([1f40052](https://github.com/nandohdc/bloodtrail/commit/1f40052dfd3db0966316f6fc9449ebc02bf028b3))
* **openspec:** archive the ci-topology cost and package change ([#444](https://github.com/nandohdc/bloodtrail/issues/444)) ([6b02f8a](https://github.com/nandohdc/bloodtrail/commit/6b02f8a3a912d10ce169c645cbb9516a5c04f06f))
* **openspec:** fold the ci-topology cost and package delta ([#444](https://github.com/nandohdc/bloodtrail/issues/444)) ([f18ab84](https://github.com/nandohdc/bloodtrail/commit/f18ab846f3809097cd17ee42adceafa63f9c8007))
* **openspec:** fold the ci-topology cost and package delta ([#444](https://github.com/nandohdc/bloodtrail/issues/444)) ([16d2c7f](https://github.com/nandohdc/bloodtrail/commit/16d2c7f194cc2edbac4a90471583dd8a11f5fbd1))

## [0.17.3](https://github.com/nandohdc/bloodtrail/compare/v0.17.2...v0.17.3) (2026-09-10)


### Fixed

* **ci:** pin Sonar Node and reject floating majors ([#434](https://github.com/nandohdc/bloodtrail/issues/434)) ([63dcf49](https://github.com/nandohdc/bloodtrail/commit/63dcf49b943f60e4cd734db9889fd45ee7964b9b))
* **ci:** pin Sonar Node and reject floating majors ([#434](https://github.com/nandohdc/bloodtrail/issues/434)) ([e33d100](https://github.com/nandohdc/bloodtrail/commit/e33d10031d32578ab28cd450664fc6de13e51507))


### Documentation

* **openspec:** archive the sonar Node pin change ([#434](https://github.com/nandohdc/bloodtrail/issues/434)) ([7389d05](https://github.com/nandohdc/bloodtrail/commit/7389d05aa3ebeb1f76894cfadc246f2d02353e13))
* **openspec:** archive the sonar Node pin change ([#434](https://github.com/nandohdc/bloodtrail/issues/434)) ([ed2321c](https://github.com/nandohdc/bloodtrail/commit/ed2321cc6ed6e63fdd7a001759c5db1c18820fa5))
* **openspec:** propose correcting ci-topology cost and package claims ([#444](https://github.com/nandohdc/bloodtrail/issues/444)) ([e7392de](https://github.com/nandohdc/bloodtrail/commit/e7392de8a2e2c8e269a699b5059b85b4e5e49b48))
* **openspec:** propose correcting ci-topology cost and package claims ([#444](https://github.com/nandohdc/bloodtrail/issues/444)) ([4cd0ea5](https://github.com/nandohdc/bloodtrail/commit/4cd0ea54c0ae870f1e07f72377bb3b378e2a9e10))

## [0.17.2](https://github.com/nandohdc/bloodtrail/compare/v0.17.1...v0.17.2) (2026-09-10)


### Documentation

* **openspec:** propose pinning the sonar Node and rejecting floating majors ([#434](https://github.com/nandohdc/bloodtrail/issues/434)) ([7c993fd](https://github.com/nandohdc/bloodtrail/commit/7c993fd50b645342ae7a988f37341a7fd8c075c3))
* **openspec:** propose pinning the sonar Node and rejecting floating majors ([#434](https://github.com/nandohdc/bloodtrail/issues/434)) ([b09973c](https://github.com/nandohdc/bloodtrail/commit/b09973c5c5f4ae62ff7176a906a1c074ea2826d6))

## [0.17.1](https://github.com/nandohdc/bloodtrail/compare/v0.17.0...v0.17.1) (2026-09-10)


### Fixed

* **contract:** enforce code-point provenance order ([#423](https://github.com/nandohdc/bloodtrail/issues/423)) ([ee430bc](https://github.com/nandohdc/bloodtrail/commit/ee430bc6a7ca52671b294e8c73f0e2ea3ace67bf))
* **contract:** lift the validation bullet list out of a nested template ([#423](https://github.com/nandohdc/bloodtrail/issues/423)) ([eeebae6](https://github.com/nandohdc/bloodtrail/commit/eeebae6d73e5a26db3e6778f56ee95756fa146c6))
* **governance:** advance the frozen-contract bindings to the corrected endpoint ([#423](https://github.com/nandohdc/bloodtrail/issues/423)) ([c447853](https://github.com/nandohdc/bloodtrail/commit/c4478532bb3478db606a5695f1150ea7764596bd))
* **governance:** rebind frozen-contract gates to the code-point candidate ([#423](https://github.com/nandohdc/bloodtrail/issues/423)) ([4f322ce](https://github.com/nandohdc/bloodtrail/commit/4f322ce7660c7ebbf48f10e8485a4c04364d6e52))


### Documentation

* **openspec:** archive the code-point provenance order change ([#423](https://github.com/nandohdc/bloodtrail/issues/423)) ([a30f9f6](https://github.com/nandohdc/bloodtrail/commit/a30f9f6dcd5ba3281432155fa151fcc98013076a))
* **openspec:** declare the pinned coupling control in the [#423](https://github.com/nandohdc/bloodtrail/issues/423) owned-path inventory ([be0f108](https://github.com/nandohdc/bloodtrail/commit/be0f1081f0a5914a5148e809849ef560dbf47bcd))
* **openspec:** plan contract gate rebinding ([#423](https://github.com/nandohdc/bloodtrail/issues/423)) ([f09fb72](https://github.com/nandohdc/bloodtrail/commit/f09fb7294cc43ce7e0531579df0ed020b6dc9f42))
* **openspec:** plan cumulative contract binding ([#423](https://github.com/nandohdc/bloodtrail/issues/423)) ([59f6fd9](https://github.com/nandohdc/bloodtrail/commit/59f6fd9ed787facc18779ed9825ee608b8cbf711))
* **openspec:** plan frozen-contract rebinding for [#423](https://github.com/nandohdc/bloodtrail/issues/423) ([f02d457](https://github.com/nandohdc/bloodtrail/commit/f02d45723e1f84aef649db06272bcc63258856e9))
* **openspec:** plan the owned-path correction for the pinned coupling control ([#423](https://github.com/nandohdc/bloodtrail/issues/423)) ([4789b48](https://github.com/nandohdc/bloodtrail/commit/4789b48864dac1dda283228f80762c392f2f2882))
* **openspec:** preserve cumulative contract binding for [#423](https://github.com/nandohdc/bloodtrail/issues/423) ([f9f1a32](https://github.com/nandohdc/bloodtrail/commit/f9f1a321849c5fcb8f88a5cc04cad1802a8c0360))
* **openspec:** propose code-point order conformance ([#423](https://github.com/nandohdc/bloodtrail/issues/423)) ([938f27f](https://github.com/nandohdc/bloodtrail/commit/938f27f8919cc44db3a79de7b9989b734ebab73e))
* **openspec:** propose code-point order conformance ([#423](https://github.com/nandohdc/bloodtrail/issues/423)) ([b9f4a77](https://github.com/nandohdc/bloodtrail/commit/b9f4a772523a579c9bf6158c990054e640cae14d))
* **openspec:** reconcile the [#423](https://github.com/nandohdc/bloodtrail/issues/423) planning packet with main ([#423](https://github.com/nandohdc/bloodtrail/issues/423)) ([afe566b](https://github.com/nandohdc/bloodtrail/commit/afe566bbf53a65ed16642c312d0a2b5e3a539900))
* **openspec:** record rebinding plan merge ([#423](https://github.com/nandohdc/bloodtrail/issues/423)) ([e3fbdf9](https://github.com/nandohdc/bloodtrail/commit/e3fbdf90d68ae9af4889e66bb52396dc1cfd5eb4))
* **openspec:** record the [#423](https://github.com/nandohdc/bloodtrail/issues/423) lifecycle evidence ([#423](https://github.com/nandohdc/bloodtrail/issues/423)) ([2c6c3a2](https://github.com/nandohdc/bloodtrail/commit/2c6c3a240f90e3fd36b66cdec77913501453902c))
* **openspec:** refresh cumulative binding assessment ([#423](https://github.com/nandohdc/bloodtrail/issues/423)) ([4c06a00](https://github.com/nandohdc/bloodtrail/commit/4c06a00052027a38324d369fbe5b6bfc8dee85bb))
* **openspec:** refresh rebinding assessment ([#423](https://github.com/nandohdc/bloodtrail/issues/423)) ([705e99a](https://github.com/nandohdc/bloodtrail/commit/705e99a058102561b1ab411ce5401338e2c71cd8))
* **openspec:** refresh the owned-path assessment ([#423](https://github.com/nandohdc/bloodtrail/issues/423)) ([4921d39](https://github.com/nandohdc/bloodtrail/commit/4921d39dbd86c72c0df3b43424a268499cf1265a))

## [0.17.0](https://github.com/nandohdc/bloodtrail/compare/v0.16.0...v0.17.0) (2026-09-09)


### Added

* **contract:** add derived field provenance ([#95](https://github.com/nandohdc/bloodtrail/issues/95)) ([49eaead](https://github.com/nandohdc/bloodtrail/commit/49eaead4481f6e160257ad582b65669dc210149b))
* **contract:** add derived field provenance ([#95](https://github.com/nandohdc/bloodtrail/issues/95)) ([41f4e00](https://github.com/nandohdc/bloodtrail/commit/41f4e00b22666c429c5117997450878c9137756b))


### Fixed

* **collector:** realign generated projections and fixtures with contract 1.1.0 ([#95](https://github.com/nandohdc/bloodtrail/issues/95)) ([a851483](https://github.com/nandohdc/bloodtrail/commit/a851483e0d6d4d3c702dbc4079e420f398ee9d9f))
* **contract:** decompose provenance validation ([#95](https://github.com/nandohdc/bloodtrail/issues/95)) ([f69f3b7](https://github.com/nandohdc/bloodtrail/commit/f69f3b7f60c5cfddd6311c6aa4f242280e1ce5d0))
* **contract:** simplify provenance validation ([#95](https://github.com/nandohdc/bloodtrail/issues/95)) ([dce2462](https://github.com/nandohdc/bloodtrail/commit/dce24621303eb9707fc991c1e03e04630906cabb))
* **governance:** advance the CRA contract pin to 1.1.0 ([#95](https://github.com/nandohdc/bloodtrail/issues/95), [#426](https://github.com/nandohdc/bloodtrail/issues/426)) ([e275b8d](https://github.com/nandohdc/bloodtrail/commit/e275b8d4242503cd867a6896fc6d129cc274d8d5))
* **governance:** bind CRA to review baseline ([#95](https://github.com/nandohdc/bloodtrail/issues/95)) ([34aaaa1](https://github.com/nandohdc/bloodtrail/commit/34aaaa16f87f0ed2fa08cf2077b97b091e39cb88))
* **governance:** bind derived provenance candidate ([#95](https://github.com/nandohdc/bloodtrail/issues/95)) ([f425fbc](https://github.com/nandohdc/bloodtrail/commit/f425fbc6d2cbd07bb602be76e1e9819ca2adfdd7))
* **governance:** bind final provenance candidate ([#95](https://github.com/nandohdc/bloodtrail/issues/95)) ([b8fbaba](https://github.com/nandohdc/bloodtrail/commit/b8fbaba1350cd4c2daaad30b36ffdb9bd927ac77))
* **governance:** rebind provenance candidate ([#95](https://github.com/nandohdc/bloodtrail/issues/95)) ([48a5bb4](https://github.com/nandohdc/bloodtrail/commit/48a5bb48b5b53894e44a7d5f5c9d99432a596134))
* **governance:** rebind the contract baseline to the fold commit ([#95](https://github.com/nandohdc/bloodtrail/issues/95)) ([80101f1](https://github.com/nandohdc/bloodtrail/commit/80101f1dd5bf71abfa274ef945343783eaae3dfa))
* **governance:** resolve a governed candidate after it is archived ([#95](https://github.com/nandohdc/bloodtrail/issues/95)) ([f20b7cb](https://github.com/nandohdc/bloodtrail/commit/f20b7cb554de751e2867f5b9150c78a36f471645))
* **governance:** resolve a governed candidate after it is archived ([#95](https://github.com/nandohdc/bloodtrail/issues/95)) ([288b82d](https://github.com/nandohdc/bloodtrail/commit/288b82d6aec71427506d4ef69beff48da2561522))


### Documentation

* **openspec:** archive add-derived-field-provenance ([#95](https://github.com/nandohdc/bloodtrail/issues/95)) ([a87a477](https://github.com/nandohdc/bloodtrail/commit/a87a4776636b554d61dd10dfcdd76386b0a3a11a))
* **openspec:** archive add-derived-field-provenance ([#95](https://github.com/nandohdc/bloodtrail/issues/95)) ([c234a1d](https://github.com/nandohdc/bloodtrail/commit/c234a1d4e8a1e4a8d411fea42b7f85e43b3edbb8))
* **openspec:** bind provenance CRA to baseline ([#95](https://github.com/nandohdc/bloodtrail/issues/95)) ([cfbf09a](https://github.com/nandohdc/bloodtrail/commit/cfbf09a0b423f1fe61a176a50e6f8e089cf4d1fb))
* **openspec:** fold derived field provenance into canonical specs ([#95](https://github.com/nandohdc/bloodtrail/issues/95)) ([e5a83f4](https://github.com/nandohdc/bloodtrail/commit/e5a83f4589485b4d33adfd45a1cfa92fdddce964))
* **openspec:** fold derived-field provenance into canonical specs ([#95](https://github.com/nandohdc/bloodtrail/issues/95)) ([8d11f27](https://github.com/nandohdc/bloodtrail/commit/8d11f273cd4512fdc9b2f08b1663fb8557233137))
* **openspec:** own collector projections and correct decision source ([#95](https://github.com/nandohdc/bloodtrail/issues/95)) ([7e7573b](https://github.com/nandohdc/bloodtrail/commit/7e7573b5113d30b16233ff0cd276b4409d8abea4))
* **openspec:** own the canonical capability specs for the fold ([#95](https://github.com/nandohdc/bloodtrail/issues/95)) ([426a86b](https://github.com/nandohdc/bloodtrail/commit/426a86b822acf8678d6d96df0ef2f7268fb782c5))
* **openspec:** own the CRA fixtures advanced by the pin move ([#95](https://github.com/nandohdc/bloodtrail/issues/95), [#426](https://github.com/nandohdc/bloodtrail/issues/426)) ([525c4ba](https://github.com/nandohdc/bloodtrail/commit/525c4ba020d1954427446e23948fc889cd49743c))
* **openspec:** own the CRA schema for the contract pin move ([#95](https://github.com/nandohdc/bloodtrail/issues/95)) ([4877afe](https://github.com/nandohdc/bloodtrail/commit/4877afe1ec46616ae7a4ea7c3fb9415ce5ff8970))
* **openspec:** propose derived-field provenance ([#95](https://github.com/nandohdc/bloodtrail/issues/95)) ([cdecd7f](https://github.com/nandohdc/bloodtrail/commit/cdecd7f3f2804517d9aa25ee4322b6486fd7a5bb))
* **openspec:** propose derived-field provenance ([#95](https://github.com/nandohdc/bloodtrail/issues/95)) ([1dd420b](https://github.com/nandohdc/bloodtrail/commit/1dd420b3abd76c43543e5bcc8717e6f48250ff95))
* **openspec:** record corrected provenance verification ([#95](https://github.com/nandohdc/bloodtrail/issues/95)) ([c7a37bf](https://github.com/nandohdc/bloodtrail/commit/c7a37bf4f1f74027f83d453023fefc48bf76b809))
* **openspec:** record final provenance verification ([#95](https://github.com/nandohdc/bloodtrail/issues/95)) ([2bcc00b](https://github.com/nandohdc/bloodtrail/commit/2bcc00bbeacec3f4e2b4ae834b63bea5985a1c04))
* **openspec:** record provenance delivery ([#95](https://github.com/nandohdc/bloodtrail/issues/95)) ([27e1654](https://github.com/nandohdc/bloodtrail/commit/27e1654b89970e971552f3f7903ff2c6128cc8c0))
* **openspec:** record provenance verification ([#95](https://github.com/nandohdc/bloodtrail/issues/95)) ([01f634c](https://github.com/nandohdc/bloodtrail/commit/01f634c1cb5d9ef9c0bc57eb374169d415f80d7e))
* **openspec:** record the canonical fold verification ([#95](https://github.com/nandohdc/bloodtrail/issues/95)) ([1b19321](https://github.com/nandohdc/bloodtrail/commit/1b1932103ff0412a7a8d8b2b5a793379df355703))
* **openspec:** record the CRA pin move in the fold verification ([#95](https://github.com/nandohdc/bloodtrail/issues/95), [#426](https://github.com/nandohdc/bloodtrail/issues/426)) ([c6779ad](https://github.com/nandohdc/bloodtrail/commit/c6779ad2db91f10e19acdb1821606fbe897427ab))
* **openspec:** record verification at the corrected head ([#95](https://github.com/nandohdc/bloodtrail/issues/95)) ([736f721](https://github.com/nandohdc/bloodtrail/commit/736f721135adeb489aeccc27d61789117d82640b))
* **openspec:** scope derived contract projection ([#95](https://github.com/nandohdc/bloodtrail/issues/95)) ([722cd4d](https://github.com/nandohdc/bloodtrail/commit/722cd4d1fd5513ab54aed0c1b3d1e870f5a68761))

## [0.16.0](https://github.com/nandohdc/bloodtrail/compare/v0.15.0...v0.16.0) (2026-09-09)


### Added

* **sdk-node:** implement the remaining governed delivery classes ([#112](https://github.com/nandohdc/bloodtrail/issues/112)) ([753c8cf](https://github.com/nandohdc/bloodtrail/commit/753c8cf1ccf3f30abd31eb1cbcc42044ed1b607d))
* **sdk-node:** implement the remaining governed delivery classes ([#112](https://github.com/nandohdc/bloodtrail/issues/112)) ([a59cec8](https://github.com/nandohdc/bloodtrail/commit/a59cec8a41fa17f4149e9f54360a77b62356a7ec))


### Documentation

* **openspec:** archive implement-remaining-delivery-classes ([#112](https://github.com/nandohdc/bloodtrail/issues/112)) ([afaffa1](https://github.com/nandohdc/bloodtrail/commit/afaffa1815d636db41fa2af6cebeda96392ff679))
* **openspec:** archive implement-remaining-delivery-classes ([#112](https://github.com/nandohdc/bloodtrail/issues/112)) ([fb43ed7](https://github.com/nandohdc/bloodtrail/commit/fb43ed70108720ff50d1d212ab450f8b82781256))
* **openspec:** archive ratify-collector-storage-semantics ([#114](https://github.com/nandohdc/bloodtrail/issues/114)) ([dda8cf8](https://github.com/nandohdc/bloodtrail/commit/dda8cf84012d4ce7b22347ba3ee11981637fd48c))
* **openspec:** archive ratify-collector-storage-semantics ([#114](https://github.com/nandohdc/bloodtrail/issues/114)) ([320a51d](https://github.com/nandohdc/bloodtrail/commit/320a51d347d3701df4b82e80bed6c1eeb2b2f193))
* **openspec:** archive reconcile-tracker-and-workspace-docs ([#308](https://github.com/nandohdc/bloodtrail/issues/308), [#412](https://github.com/nandohdc/bloodtrail/issues/412)) ([8dd355a](https://github.com/nandohdc/bloodtrail/commit/8dd355a2c351c8699acdec7d9204edc4e494d86b))
* **openspec:** archive reconcile-tracker-and-workspace-docs ([#308](https://github.com/nandohdc/bloodtrail/issues/308), [#412](https://github.com/nandohdc/bloodtrail/issues/412)) ([75c8fbe](https://github.com/nandohdc/bloodtrail/commit/75c8fbecb32f757decfbba93db047f955a140487))
* **openspec:** correct ci-topology to name every declared workspace ([4596049](https://github.com/nandohdc/bloodtrail/commit/4596049ef7dd70ac2d95988a153d3ad6a0147d97))
* **openspec:** fold collector-storage-semantics spec ([#114](https://github.com/nandohdc/bloodtrail/issues/114)) ([c52b442](https://github.com/nandohdc/bloodtrail/commit/c52b44238980f55623e3904ab2c6ad093f138fba))
* **openspec:** fold collector-storage-semantics spec ([#114](https://github.com/nandohdc/bloodtrail/issues/114)) ([555355a](https://github.com/nandohdc/bloodtrail/commit/555355ac8b1ae67b0b381006a031c5024cffcca3))
* **openspec:** fold the remaining delivery classes spec ([#112](https://github.com/nandohdc/bloodtrail/issues/112)) ([13bae3e](https://github.com/nandohdc/bloodtrail/commit/13bae3e4318b4dd872653e03387b7808c650c996))
* **openspec:** fold the remaining delivery classes spec ([#112](https://github.com/nandohdc/bloodtrail/issues/112)) ([437d27a](https://github.com/nandohdc/bloodtrail/commit/437d27a90f06e02f8fd1606e9ea10bfe034821b7))
* **openspec:** fold tracker and workspace-coverage specs ([#308](https://github.com/nandohdc/bloodtrail/issues/308), [#412](https://github.com/nandohdc/bloodtrail/issues/412)) ([a424c26](https://github.com/nandohdc/bloodtrail/commit/a424c2660031a2074e400f2a8a8a4b4558ddf3df))
* **openspec:** fold tracker and workspace-coverage specs ([#308](https://github.com/nandohdc/bloodtrail/issues/308), [#412](https://github.com/nandohdc/bloodtrail/issues/412)) ([9943c01](https://github.com/nandohdc/bloodtrail/commit/9943c014c909155ecc4fb8dceb5008db06a41498))
* **openspec:** propose collector storage semantics ([#114](https://github.com/nandohdc/bloodtrail/issues/114)) ([2f2fa20](https://github.com/nandohdc/bloodtrail/commit/2f2fa2007c076f76dec808f22ed2ec4d0bef0018))
* **openspec:** propose collector storage semantics ([#114](https://github.com/nandohdc/bloodtrail/issues/114)) ([6bf5c39](https://github.com/nandohdc/bloodtrail/commit/6bf5c39a8faaf86230831695be45ba322b398d1f))
* **openspec:** propose the remaining delivery classes ([#112](https://github.com/nandohdc/bloodtrail/issues/112)) ([14f5392](https://github.com/nandohdc/bloodtrail/commit/14f5392fabb94b437a79d77e4c12815ce6170424))
* **openspec:** propose the remaining delivery classes ([#112](https://github.com/nandohdc/bloodtrail/issues/112)) ([40a5f67](https://github.com/nandohdc/bloodtrail/commit/40a5f67cc5d2a4c99db137cd24065c7b2daa1fea))
* **openspec:** require concurrency-safe transaction dedup ([#112](https://github.com/nandohdc/bloodtrail/issues/112)) ([8e37437](https://github.com/nandohdc/bloodtrail/commit/8e37437d4869a4fc2164ce73ae8bf464948b4426))
* reconcile tracker and workspace documentation with reality ([#308](https://github.com/nandohdc/bloodtrail/issues/308), [#412](https://github.com/nandohdc/bloodtrail/issues/412)) ([4bc0e7e](https://github.com/nandohdc/bloodtrail/commit/4bc0e7e41a2dad40b30a5e093f1f32ef1e9dd718))
* reconcile tracker and workspace documentation with reality ([#308](https://github.com/nandohdc/bloodtrail/issues/308), [#412](https://github.com/nandohdc/bloodtrail/issues/412)) ([b0820c0](https://github.com/nandohdc/bloodtrail/commit/b0820c0ef8b98815d991d9231b1fdeef3bde9730))

## [0.15.0](https://github.com/nandohdc/bloodtrail/compare/v0.14.0...v0.15.0) (2026-09-09)


### Added

* **sdk-core:** freeze the public API surface ([#110](https://github.com/nandohdc/bloodtrail/issues/110)) ([8a91854](https://github.com/nandohdc/bloodtrail/commit/8a91854f4e7b19a17a77c95e2effc645368366c7))
* **sdk-core:** freeze the public API surface ([#110](https://github.com/nandohdc/bloodtrail/issues/110)) ([b665c73](https://github.com/nandohdc/bloodtrail/commit/b665c73ef5d497b3d81b3c414dc9fe71f0427347))
* **sdk-node:** freeze the public API surface ([#111](https://github.com/nandohdc/bloodtrail/issues/111)) ([#405](https://github.com/nandohdc/bloodtrail/issues/405)) ([54f4eec](https://github.com/nandohdc/bloodtrail/commit/54f4eec1260fcb4a53c3aa009477e23b1dd5a4cf))


### Fixed

* **collector:** exclude retry_attempt from deduplication key ([#391](https://github.com/nandohdc/bloodtrail/issues/391)) ([ee595a8](https://github.com/nandohdc/bloodtrail/commit/ee595a8d541b5b143caaafe23a8bd4e7a66c79b1))
* **collector:** exclude retry_attempt from deduplication key ([#391](https://github.com/nandohdc/bloodtrail/issues/391)) ([f36a5da](https://github.com/nandohdc/bloodtrail/commit/f36a5da5845cad31a0596b2ff95ad9836560c800))


### Documentation

* **openspec:** archive fix-collector-dedup-retry-conflict ([#391](https://github.com/nandohdc/bloodtrail/issues/391)) ([7f74c6e](https://github.com/nandohdc/bloodtrail/commit/7f74c6e3a79560ab24000f45e51d4f22df812404))
* **openspec:** archive fix-collector-dedup-retry-conflict ([#391](https://github.com/nandohdc/bloodtrail/issues/391)) ([1f3a55e](https://github.com/nandohdc/bloodtrail/commit/1f3a55e44994a6e30c6497814c49a13e3065a46a))
* **openspec:** archive freeze-sdk-core-api-surface ([#110](https://github.com/nandohdc/bloodtrail/issues/110)) ([5f408e7](https://github.com/nandohdc/bloodtrail/commit/5f408e789e4b49a1f4ce25a5ffb44f487f185a04))
* **openspec:** archive freeze-sdk-core-api-surface ([#110](https://github.com/nandohdc/bloodtrail/issues/110)) ([2ba035e](https://github.com/nandohdc/bloodtrail/commit/2ba035e864354988401a9df1cdc4c47bf0390e15))
* **openspec:** archive freeze-sdk-node-api-surface ([#111](https://github.com/nandohdc/bloodtrail/issues/111)) ([52dce2a](https://github.com/nandohdc/bloodtrail/commit/52dce2a774d87a03c998bd7bfeb86d2d104e45bd))
* **openspec:** archive freeze-sdk-node-api-surface ([#111](https://github.com/nandohdc/bloodtrail/issues/111)) ([260f496](https://github.com/nandohdc/bloodtrail/commit/260f496d0943604796762247eb6002479ed7bcdb))
* **openspec:** archive verify-delivery-vertical-slice ([#109](https://github.com/nandohdc/bloodtrail/issues/109)) ([cbbd044](https://github.com/nandohdc/bloodtrail/commit/cbbd044c4533fc0483d6e8bbdb4f7eb62a0575bc))
* **openspec:** archive verify-delivery-vertical-slice ([#109](https://github.com/nandohdc/bloodtrail/issues/109)) ([c13e105](https://github.com/nandohdc/bloodtrail/commit/c13e1056f75ae9ef653737b3a005d4767b364f35))
* **openspec:** fold fix-collector-dedup-retry-conflict spec ([#391](https://github.com/nandohdc/bloodtrail/issues/391)) ([4855cff](https://github.com/nandohdc/bloodtrail/commit/4855cffd43709e0265d485d24fd35ee41dc8b1f8))
* **openspec:** fold fix-collector-dedup-retry-conflict spec ([#391](https://github.com/nandohdc/bloodtrail/issues/391)) ([02b349f](https://github.com/nandohdc/bloodtrail/commit/02b349ff1b7b699e5993e68a08e6d925a9bbea64))
* **openspec:** fold freeze-sdk-core-api-surface spec ([#110](https://github.com/nandohdc/bloodtrail/issues/110)) ([0f60399](https://github.com/nandohdc/bloodtrail/commit/0f6039985e99da18b3293220d6cfac6ce34eb9b1))
* **openspec:** fold freeze-sdk-core-api-surface spec ([#110](https://github.com/nandohdc/bloodtrail/issues/110)) ([3ecd5d4](https://github.com/nandohdc/bloodtrail/commit/3ecd5d45780db63d0a1c3086e75b9c5b594b043c))
* **openspec:** fold freeze-sdk-core-api-surface spec ([#110](https://github.com/nandohdc/bloodtrail/issues/110)) ([aa7262a](https://github.com/nandohdc/bloodtrail/commit/aa7262aada47ec04c2fe391c4e435042a53ec5dd))
* **openspec:** fold freeze-sdk-node-api-surface spec ([#111](https://github.com/nandohdc/bloodtrail/issues/111)) ([7522c72](https://github.com/nandohdc/bloodtrail/commit/7522c724a9caebc179dee59a2ef2ecf77b70913b))
* **openspec:** fold freeze-sdk-node-api-surface spec ([#111](https://github.com/nandohdc/bloodtrail/issues/111)) ([6e956e2](https://github.com/nandohdc/bloodtrail/commit/6e956e2e3ea3528f306ea14859e76a26e6ff2bbf))
* **openspec:** propose fix-collector-dedup-retry-conflict ([#391](https://github.com/nandohdc/bloodtrail/issues/391)) ([8da0490](https://github.com/nandohdc/bloodtrail/commit/8da049011b541262ca3dcb3edfc7ab17a41cc752))
* **openspec:** propose fix-collector-dedup-retry-conflict ([#391](https://github.com/nandohdc/bloodtrail/issues/391)) ([5bf5367](https://github.com/nandohdc/bloodtrail/commit/5bf5367842fbaf0287b941b2f808a1ef8fbc38fc))
* **openspec:** propose freeze-sdk-core-api-surface ([#110](https://github.com/nandohdc/bloodtrail/issues/110)) ([b5dde92](https://github.com/nandohdc/bloodtrail/commit/b5dde92d4169440c9d00166b1090afe00ac7d106))
* **openspec:** propose freeze-sdk-core-api-surface ([#110](https://github.com/nandohdc/bloodtrail/issues/110)) ([590de5e](https://github.com/nandohdc/bloodtrail/commit/590de5e94fbc64e75985c6b8229fdfc2942d082f))
* **openspec:** propose freeze-sdk-node-api-surface ([#111](https://github.com/nandohdc/bloodtrail/issues/111)) ([#404](https://github.com/nandohdc/bloodtrail/issues/404)) ([da29fd0](https://github.com/nandohdc/bloodtrail/commit/da29fd048ea92626d7a34fb49a8a4f41e6e2cff5))
* **openspec:** propose verify-delivery-vertical-slice ([#109](https://github.com/nandohdc/bloodtrail/issues/109)) ([2833852](https://github.com/nandohdc/bloodtrail/commit/2833852489e162954bdd495a4c466cbdc75fee84))
* **openspec:** propose verify-delivery-vertical-slice ([#109](https://github.com/nandohdc/bloodtrail/issues/109)) ([b244a80](https://github.com/nandohdc/bloodtrail/commit/b244a80ad8f960e2828b1f59e68045e2df28ed66))
* **openspec:** verify delivery vertical slice ([#109](https://github.com/nandohdc/bloodtrail/issues/109)) ([f225cf9](https://github.com/nandohdc/bloodtrail/commit/f225cf90cd8279128a7d926c6af67ad434a5b1ac))
* **openspec:** verify delivery vertical slice ([#109](https://github.com/nandohdc/bloodtrail/issues/109)) ([de42f52](https://github.com/nandohdc/bloodtrail/commit/de42f52b3fbb0f7d017c06d516dbbb4be9d3ae4b))

## [0.14.0](https://github.com/nandohdc/bloodtrail/compare/v0.13.0...v0.14.0) (2026-09-08)


### Added

* **node:** add deadline-bounded delivery shutdown ([#106](https://github.com/nandohdc/bloodtrail/issues/106)) ([0ef8c8e](https://github.com/nandohdc/bloodtrail/commit/0ef8c8e233657ac540c51d22ba14d01556bb9f3e))
* **node:** implement deadline-bounded delivery shutdown ([#106](https://github.com/nandohdc/bloodtrail/issues/106)) ([df64383](https://github.com/nandohdc/bloodtrail/commit/df64383458c97d94fe8e4c11a8330381e5aba3e9))


### Documentation

* **openspec:** archive delivery shutdown ([#106](https://github.com/nandohdc/bloodtrail/issues/106)) ([34cc629](https://github.com/nandohdc/bloodtrail/commit/34cc6291458273e221f0aed634aac335447ca689))
* **openspec:** archive delivery shutdown ([#106](https://github.com/nandohdc/bloodtrail/issues/106)) ([128680c](https://github.com/nandohdc/bloodtrail/commit/128680cfe5c533e19e502c372240b3db8c8b0048))
* **openspec:** assess delivery shutdown ([#106](https://github.com/nandohdc/bloodtrail/issues/106)) ([4759f71](https://github.com/nandohdc/bloodtrail/commit/4759f713d6c6f6caf054925a78d3954d05b7cbf5))
* **openspec:** fold delivery shutdown spec ([#106](https://github.com/nandohdc/bloodtrail/issues/106)) ([05e2865](https://github.com/nandohdc/bloodtrail/commit/05e2865653583b2a1c1061fe969ad5d505504d98))
* **openspec:** fold delivery shutdown spec ([#106](https://github.com/nandohdc/bloodtrail/issues/106)) ([e062312](https://github.com/nandohdc/bloodtrail/commit/e062312c04e16f6d71da30119c5c09e82591d441))

## [0.13.0](https://github.com/nandohdc/bloodtrail/compare/v0.12.0...v0.13.0) (2026-09-08)


### Added

* **node:** add bounded delivery backpressure ([#105](https://github.com/nandohdc/bloodtrail/issues/105)) ([135f80f](https://github.com/nandohdc/bloodtrail/commit/135f80f841e5a2dfdcbffd664abaaa0624806133))
* **node:** implement bounded delivery backpressure ([#105](https://github.com/nandohdc/bloodtrail/issues/105)) ([a39462c](https://github.com/nandohdc/bloodtrail/commit/a39462c3c13e2855cb9a2616176040c9f7491e74))


### Documentation

* **openspec:** archive delivery retry semantics ([#104](https://github.com/nandohdc/bloodtrail/issues/104)) ([42c86ec](https://github.com/nandohdc/bloodtrail/commit/42c86ecc0920815ed57b6e28f93edbd3e0752077))
* **openspec:** archive delivery retry semantics ([#104](https://github.com/nandohdc/bloodtrail/issues/104)) ([36f8446](https://github.com/nandohdc/bloodtrail/commit/36f84462b46f6772805f100da7b4536a007b3ff4))
* **openspec:** assess delivery backpressure ([#105](https://github.com/nandohdc/bloodtrail/issues/105)) ([b6b6de1](https://github.com/nandohdc/bloodtrail/commit/b6b6de11e2fd7767d18c0d131fa6270d532354d4))
* **openspec:** fold delivery backpressure spec ([#105](https://github.com/nandohdc/bloodtrail/issues/105)) ([44583e2](https://github.com/nandohdc/bloodtrail/commit/44583e2c32e51986523cbb13aa9277d7468a4a0a))
* **openspec:** fold delivery backpressure spec ([#105](https://github.com/nandohdc/bloodtrail/issues/105)) ([30784af](https://github.com/nandohdc/bloodtrail/commit/30784afe70286e0f3fa5ea55f505028a68b45adb))

## [0.12.0](https://github.com/nandohdc/bloodtrail/compare/v0.11.0...v0.12.0) (2026-09-08)


### Added

* **node:** implement bounded delivery retry semantics ([#104](https://github.com/nandohdc/bloodtrail/issues/104)) ([ed6a24d](https://github.com/nandohdc/bloodtrail/commit/ed6a24dd7ae94790b1ec69da66e5b0e5b5523f98))

## [0.11.0](https://github.com/nandohdc/bloodtrail/compare/v0.10.0...v0.11.0) (2026-09-08)


### Added

* **collector:** implement bounded ingress idempotency and deduplication ([#108](https://github.com/nandohdc/bloodtrail/issues/108)) ([b06a7e9](https://github.com/nandohdc/bloodtrail/commit/b06a7e9584e608a36137d158d60db55431ff254e))
* **collector:** implement bounded ingress idempotency and deduplication ([#108](https://github.com/nandohdc/bloodtrail/issues/108)) ([5771f66](https://github.com/nandohdc/bloodtrail/commit/5771f66b4001d89451e4d9c3a5d6ab68919d6351))
* **node:** add HTTP delivery handoff ([a687098](https://github.com/nandohdc/bloodtrail/commit/a687098d6fa2cde094f20c6ae51011b7a4399826))
* **node:** add HTTP delivery handoff ([#103](https://github.com/nandohdc/bloodtrail/issues/103)) ([ffd698f](https://github.com/nandohdc/bloodtrail/commit/ffd698f37a8129aeb2c16f20096a2c604e85744f))


### Fixed

* **governance:** preserve assessment baselines across merges ([6b9b94f](https://github.com/nandohdc/bloodtrail/commit/6b9b94f0b2603dc12417eb766e2568aa771652a4))
* **governance:** preserve assessment baselines across merges ([2df9e4b](https://github.com/nandohdc/bloodtrail/commit/2df9e4b078ac74e9f6ec7a27e48cbd9090f61580))
* **openspec:** refresh collector assessment artifact ([#108](https://github.com/nandohdc/bloodtrail/issues/108)) ([6180947](https://github.com/nandohdc/bloodtrail/commit/6180947cfd2c23f17e3bab3108669519cccc7237))


### Documentation

* **openspec:** archive assessment baseline merge drift ([#372](https://github.com/nandohdc/bloodtrail/issues/372)) ([4aa52c3](https://github.com/nandohdc/bloodtrail/commit/4aa52c357d96579505001aba877e71103c9303be))
* **openspec:** archive assessment baseline merge drift ([#372](https://github.com/nandohdc/bloodtrail/issues/372)) ([e6248de](https://github.com/nandohdc/bloodtrail/commit/e6248dee95c95f3dcce90c7252cf210329fbc6c9))
* **openspec:** archive HTTP delivery handoff ([#103](https://github.com/nandohdc/bloodtrail/issues/103)) ([b402608](https://github.com/nandohdc/bloodtrail/commit/b402608a148f84964b10ddd5152f78de07545b20))
* **openspec:** archive HTTP delivery handoff ([#103](https://github.com/nandohdc/bloodtrail/issues/103)) ([6fcb230](https://github.com/nandohdc/bloodtrail/commit/6fcb2300fca254931d917bed5ded688027e491a8))
* **openspec:** archive implement collector idempotency and deduplication ([#108](https://github.com/nandohdc/bloodtrail/issues/108)) ([77ba037](https://github.com/nandohdc/bloodtrail/commit/77ba03724a563f48760b58ab1c9514bb582d994e))
* **openspec:** archive implement collector idempotency and deduplication ([#108](https://github.com/nandohdc/bloodtrail/issues/108)) ([d367a93](https://github.com/nandohdc/bloodtrail/commit/d367a93f195392ff8297efe9090cb56340eae368))
* **openspec:** assess HTTP delivery handoff ([#103](https://github.com/nandohdc/bloodtrail/issues/103)) ([5396fc6](https://github.com/nandohdc/bloodtrail/commit/5396fc6f2e78293e88a3ab96989b9292ca59cbfd))
* **openspec:** assess stable assessment baselines ([e210704](https://github.com/nandohdc/bloodtrail/commit/e210704f0591dc6e17a4f87abe541733b2491ef7))
* **openspec:** fold assessment baseline specification ([#372](https://github.com/nandohdc/bloodtrail/issues/372)) ([be08f4b](https://github.com/nandohdc/bloodtrail/commit/be08f4b5967b02268494dacbf84488944a2d3759))
* **openspec:** fold assessment baseline specification ([#372](https://github.com/nandohdc/bloodtrail/issues/372)) ([ceae51c](https://github.com/nandohdc/bloodtrail/commit/ceae51c31339338c5c3861d1bb501bef202b5b2a))
* **openspec:** fold collector idempotency specification ([#108](https://github.com/nandohdc/bloodtrail/issues/108)) ([4be6b20](https://github.com/nandohdc/bloodtrail/commit/4be6b2070a3df484b00ed671fbae3e84377fa7e9))
* **openspec:** fold collector idempotency specification ([#108](https://github.com/nandohdc/bloodtrail/issues/108)) ([5180305](https://github.com/nandohdc/bloodtrail/commit/5180305a60f38ba6526d18c0c4d0e4ac748a97dd))
* **openspec:** fold http delivery handoff specification ([#103](https://github.com/nandohdc/bloodtrail/issues/103)) ([7150bfe](https://github.com/nandohdc/bloodtrail/commit/7150bfea1e587b04a7c1b9c43ad69b40b37384ce))
* **openspec:** fold http delivery handoff specification ([#103](https://github.com/nandohdc/bloodtrail/issues/103)) ([43e6693](https://github.com/nandohdc/bloodtrail/commit/43e66933824b1742004b668969c1b96b75719b99))
* **openspec:** record assessment baseline verification ([3129c5b](https://github.com/nandohdc/bloodtrail/commit/3129c5bdc6c1675f51cf051a05976d886c0df721))
* **openspec:** record collector spec fold completion ([#108](https://github.com/nandohdc/bloodtrail/issues/108)) ([4a24ada](https://github.com/nandohdc/bloodtrail/commit/4a24ada926bd92dc270e8d6bacadee4c8d450a4c))
* **openspec:** record collector spec fold completion ([#108](https://github.com/nandohdc/bloodtrail/issues/108)) ([2300f20](https://github.com/nandohdc/bloodtrail/commit/2300f20866015d3ae4d0f541888597e14c8436d9))
* **openspec:** record HTTP handoff verification ([#103](https://github.com/nandohdc/bloodtrail/issues/103)) ([1d26855](https://github.com/nandohdc/bloodtrail/commit/1d26855b58de90a88caa34deddbcfa896b29d426))

## [0.10.0](https://github.com/nandohdc/bloodtrail/compare/v0.9.1...v0.10.0) (2026-09-07)


### Added

* **collector:** enforce collector authentication and contract-version validation ([#107](https://github.com/nandohdc/bloodtrail/issues/107)) ([543c1bf](https://github.com/nandohdc/bloodtrail/commit/543c1bffb0acc7665c3e67cf24bb9d75b7a4f57d))
* **collector:** enforce collector authentication and contract-version validation ([#107](https://github.com/nandohdc/bloodtrail/issues/107)) ([01a20c4](https://github.com/nandohdc/bloodtrail/commit/01a20c4b2e582eff366bbacd74c25043ec8beb56))


### Fixed

* **collector:** simplify bounds generation validation ([#107](https://github.com/nandohdc/bloodtrail/issues/107)) ([503f2d1](https://github.com/nandohdc/bloodtrail/commit/503f2d112095458ead5acc2bda46f28fe774cde2))
* **tests:** address governance checker and codescene findings ([#107](https://github.com/nandohdc/bloodtrail/issues/107)) ([593eaf3](https://github.com/nandohdc/bloodtrail/commit/593eaf37f4cbb4488866e98949e95e39b69d100e))
* **tests:** update gates for fifth collector package ([#107](https://github.com/nandohdc/bloodtrail/issues/107)) ([7a07f15](https://github.com/nandohdc/bloodtrail/commit/7a07f1502829f21ad6f25ade4934a5003d2132cf))


### Documentation

* **openspec:** archive enforce collector auth and version ([#107](https://github.com/nandohdc/bloodtrail/issues/107)) ([e93b5e7](https://github.com/nandohdc/bloodtrail/commit/e93b5e799a066d624251fc347a514157ee8c1773))
* **openspec:** archive enforce-collector-auth-and-version ([#107](https://github.com/nandohdc/bloodtrail/issues/107)) ([689f43a](https://github.com/nandohdc/bloodtrail/commit/689f43a6a4a4287b3774281c9b5cd7c64bbe7b35))
* **openspec:** extend enforce-collector-auth-and-version ownership to canonical fold targets ([#107](https://github.com/nandohdc/bloodtrail/issues/107)) ([172afd3](https://github.com/nandohdc/bloodtrail/commit/172afd31b0de0086f23281681b1d548b9edff741))
* **openspec:** fold collector specification ([#107](https://github.com/nandohdc/bloodtrail/issues/107)) ([a6bc819](https://github.com/nandohdc/bloodtrail/commit/a6bc8196ed2d754b5c60860fe06d927fc5426372))
* **openspec:** fold enforce-collector-auth-and-version specs ([#107](https://github.com/nandohdc/bloodtrail/issues/107)) ([eec13a7](https://github.com/nandohdc/bloodtrail/commit/eec13a7c0d1a88afa5e131e88a4cf917fe5318d5))

## [0.9.1](https://github.com/nandohdc/bloodtrail/compare/v0.9.0...v0.9.1) (2026-09-06)


### Documentation

* **openspec:** propose enforce-collector-auth-and-version ([#107](https://github.com/nandohdc/bloodtrail/issues/107)) ([160dc30](https://github.com/nandohdc/bloodtrail/commit/160dc30422638e4169b14c6ca208134ed411f0e8))
* **openspec:** propose enforce-collector-auth-and-version ([#107](https://github.com/nandohdc/bloodtrail/issues/107)) ([f90c81c](https://github.com/nandohdc/bloodtrail/commit/f90c81c3e8f9830a089d986a0d928d7c7422d494))

## [0.9.0](https://github.com/nandohdc/bloodtrail/compare/v0.8.0...v0.9.0) (2026-09-06)


### Added

* **governance:** enforce R14 path-class widening with signed-record acknowledgement ([#203](https://github.com/nandohdc/bloodtrail/issues/203)) ([777150b](https://github.com/nandohdc/bloodtrail/commit/777150b61a6f75ff9546b324e47e73e4382d13ec))
* **governance:** enforce R14 path-class widening with signed-record acknowledgement ([#203](https://github.com/nandohdc/bloodtrail/issues/203)) ([b7b5473](https://github.com/nandohdc/bloodtrail/commit/b7b5473910bd8d0ea6e7cfba3993339084d3e0fa))


### Fixed

* **ci:** retry coverage artifact upload and download on transport failure ([#345](https://github.com/nandohdc/bloodtrail/issues/345)) ([dc77fa1](https://github.com/nandohdc/bloodtrail/commit/dc77fa13879eb035a265e009c2605104bb551f2d))
* **ci:** retry coverage artifact upload and download on transport failure ([#345](https://github.com/nandohdc/bloodtrail/issues/345)) ([b522409](https://github.com/nandohdc/bloodtrail/commit/b522409a7d0f35449f12ebe30aa926edab8983f0))
* **openspec:** restore final newline on assessment source ([#345](https://github.com/nandohdc/bloodtrail/issues/345)) ([0a6014b](https://github.com/nandohdc/bloodtrail/commit/0a6014bdd477776f80437eeb555f558a9e3da79b))
* **openspec:** restore final newline on assessment source ([#345](https://github.com/nandohdc/bloodtrail/issues/345)) ([f25e999](https://github.com/nandohdc/bloodtrail/commit/f25e9996619b4eaaaa7aee6e660d107cfddb4f9d))


### Documentation

* **openspec:** archive enforce-r14-path-widening ([#203](https://github.com/nandohdc/bloodtrail/issues/203)) ([360fa6d](https://github.com/nandohdc/bloodtrail/commit/360fa6d332a35d1d30040ccf1f953a70c1a5a365))
* **openspec:** archive enforce-r14-path-widening ([#203](https://github.com/nandohdc/bloodtrail/issues/203)) ([30c25fc](https://github.com/nandohdc/bloodtrail/commit/30c25fc46d1e44f823bf2c129c32a7ba4dbf23fe))
* **openspec:** archive retry-artifact-transport-in-ci ([#345](https://github.com/nandohdc/bloodtrail/issues/345)) ([ba28763](https://github.com/nandohdc/bloodtrail/commit/ba28763f9bc0a5b4ac802f5b8635ea8a3e6505eb))
* **openspec:** archive retry-artifact-transport-in-ci ([#345](https://github.com/nandohdc/bloodtrail/issues/345)) ([44fc07a](https://github.com/nandohdc/bloodtrail/commit/44fc07af4d4a9c3e13fda25879b53e5102235852))
* **openspec:** propose enforce-r14-path-widening ([#203](https://github.com/nandohdc/bloodtrail/issues/203)) ([8b5b875](https://github.com/nandohdc/bloodtrail/commit/8b5b875f2324b8152bac65594f2daa611847a4e8))
* **openspec:** propose enforce-r14-path-widening ([#203](https://github.com/nandohdc/bloodtrail/issues/203)) ([474ad8c](https://github.com/nandohdc/bloodtrail/commit/474ad8cf0a2073d397e5b8c5215b066ca03015b2))
* **openspec:** propose retry-artifact-transport-in-ci ([#345](https://github.com/nandohdc/bloodtrail/issues/345)) ([90f3c72](https://github.com/nandohdc/bloodtrail/commit/90f3c72651759229c699039321b1a24f754d328c))
* **openspec:** propose retry-artifact-transport-in-ci ([#345](https://github.com/nandohdc/bloodtrail/issues/345)) ([32323d4](https://github.com/nandohdc/bloodtrail/commit/32323d421a00c14aca3d7ecd8edbe94b8c1c170c))

## [0.8.0](https://github.com/nandohdc/bloodtrail/compare/v0.7.0...v0.8.0) (2026-09-06)


### Added

* **governance:** version the sanctioned merge gate ([#246](https://github.com/nandohdc/bloodtrail/issues/246)) ([0e02b41](https://github.com/nandohdc/bloodtrail/commit/0e02b415b4da310e907d3ac3e01408af3eec8273))


### Documentation

* **openspec:** archive ratify-derived-field-trust-semantics ([#94](https://github.com/nandohdc/bloodtrail/issues/94)) ([b9e4904](https://github.com/nandohdc/bloodtrail/commit/b9e4904874b349788a519d1f153352cfc7da87d9))
* **openspec:** archive ratify-derived-field-trust-semantics ([#94](https://github.com/nandohdc/bloodtrail/issues/94)) ([f76f743](https://github.com/nandohdc/bloodtrail/commit/f76f7437d6a256d55c857678fb222b402a1dcb41))
* **openspec:** archive version-the-sanctioned-merge-gate ([#246](https://github.com/nandohdc/bloodtrail/issues/246)) ([596e3b5](https://github.com/nandohdc/bloodtrail/commit/596e3b562cf8922245fabf3fda0846b13c523abd))
* **openspec:** archive version-the-sanctioned-merge-gate ([#246](https://github.com/nandohdc/bloodtrail/issues/246)) ([99cbdac](https://github.com/nandohdc/bloodtrail/commit/99cbdaca280d2cee611906a9b0cdcc4a776edc6d))
* **openspec:** fold ratify-derived-field-trust-semantics delta into derived-field-trust-semantics ([#94](https://github.com/nandohdc/bloodtrail/issues/94)) ([edd8f2c](https://github.com/nandohdc/bloodtrail/commit/edd8f2cbd33c316f8bf530d6cdbe9313f047cf3a))
* **openspec:** fold ratify-derived-field-trust-semantics delta into derived-field-trust-semantics ([#94](https://github.com/nandohdc/bloodtrail/issues/94)) ([925a8b1](https://github.com/nandohdc/bloodtrail/commit/925a8b1693ec14e2374274f0694ca2769c4873a2))
* **openspec:** fold version-the-sanctioned-merge-gate delta into change-governance ([#246](https://github.com/nandohdc/bloodtrail/issues/246)) ([882b54f](https://github.com/nandohdc/bloodtrail/commit/882b54f20dc96e7ac88a45efdbf219b7ba9118ca))
* **openspec:** fold version-the-sanctioned-merge-gate delta into change-governance ([#246](https://github.com/nandohdc/bloodtrail/issues/246)) ([1440d4a](https://github.com/nandohdc/bloodtrail/commit/1440d4aa558080123869f354b87ae32148105d85))

## [0.7.0](https://github.com/nandohdc/bloodtrail/compare/v0.6.0...v0.7.0) (2026-09-06)


### Added

* **sdk:** rescope portability and production-scope gates ([#88](https://github.com/nandohdc/bloodtrail/issues/88)) ([c70d514](https://github.com/nandohdc/bloodtrail/commit/c70d5144d14d7e933c4a3b3b06c8ad3e76f044cc))
* **sdk:** rescope portability and production-scope gates ([#88](https://github.com/nandohdc/bloodtrail/issues/88)) ([37b605f](https://github.com/nandohdc/bloodtrail/commit/37b605fd23cf5b52e91386587bb6d9a0f17d1736))


### Documentation

* **openspec:** archive add-ci-coverage-for-every-package ([#85](https://github.com/nandohdc/bloodtrail/issues/85)) ([d74d609](https://github.com/nandohdc/bloodtrail/commit/d74d609fb1d22fe79624fb6b65a77afeafccb84d))
* **openspec:** archive add-ci-coverage-for-every-package ([#85](https://github.com/nandohdc/bloodtrail/issues/85)) ([8cc22ea](https://github.com/nandohdc/bloodtrail/commit/8cc22ea6e900ed2fc3cf5813908ca1b5daffac09))
* **openspec:** archive rescope-portability-and-production-scope-gates ([#88](https://github.com/nandohdc/bloodtrail/issues/88)) ([c49873c](https://github.com/nandohdc/bloodtrail/commit/c49873c1ccaffc3ae1ebcaac1fcd847a55a37772))
* **openspec:** archive rescope-portability-and-production-scope-gates ([#88](https://github.com/nandohdc/bloodtrail/issues/88)) ([0b4cf53](https://github.com/nandohdc/bloodtrail/commit/0b4cf5392a0b93d7d2a2f74fa9a092a2c7c18b63))
* **openspec:** fold add-ci-coverage-for-every-package spec delta into ci-topology ([122d223](https://github.com/nandohdc/bloodtrail/commit/122d223929908604bb842c2dedf89958fe26c797))
* **openspec:** fold add-ci-coverage-for-every-package spec delta into ci-topology ([3701463](https://github.com/nandohdc/bloodtrail/commit/3701463d2b77aef4e05285b3c20a122ec2544dbf))
* **openspec:** fold rescope-portability-and-production-scope-gates spec deltas ([#88](https://github.com/nandohdc/bloodtrail/issues/88)) ([c8de16e](https://github.com/nandohdc/bloodtrail/commit/c8de16ee4d5d5e8383bba42b9c629b94e9fd69a9))
* **openspec:** fold rescope-portability-and-production-scope-gates spec deltas ([#88](https://github.com/nandohdc/bloodtrail/issues/88)) ([f00b9ea](https://github.com/nandohdc/bloodtrail/commit/f00b9ea2f7db66327bb92d079ccfdedb183795d0))
* **openspec:** propose add-ci-coverage-for-every-package ([#85](https://github.com/nandohdc/bloodtrail/issues/85)) ([9ede235](https://github.com/nandohdc/bloodtrail/commit/9ede23557f79ce37560e3a4b6aeb57b23120b5ef))
* **openspec:** propose add-ci-coverage-for-every-package ([#85](https://github.com/nandohdc/bloodtrail/issues/85)) ([f6883fa](https://github.com/nandohdc/bloodtrail/commit/f6883fa23c6048533d7fd274ff6bedc46892dec1))
* **openspec:** propose ratify-derived-field-trust-semantics ([#94](https://github.com/nandohdc/bloodtrail/issues/94)) ([c1c6936](https://github.com/nandohdc/bloodtrail/commit/c1c6936aeed717ec180d8af4b8238721b7c204e2))
* **openspec:** propose ratify-derived-field-trust-semantics ([#94](https://github.com/nandohdc/bloodtrail/issues/94)) ([5928e5d](https://github.com/nandohdc/bloodtrail/commit/5928e5d2a37ece1a30c019eb9f8af4ba12ce9898))
* **openspec:** propose rescope-portability-and-production-scope-gates ([#88](https://github.com/nandohdc/bloodtrail/issues/88)) ([0ed4b36](https://github.com/nandohdc/bloodtrail/commit/0ed4b362b75fb4ccf7861a06c09bee1bc59515d7))
* **openspec:** propose rescope-portability-and-production-scope-gates ([#88](https://github.com/nandohdc/bloodtrail/issues/88)) ([63e5a59](https://github.com/nandohdc/bloodtrail/commit/63e5a59fb838cd2ca7d40b10b2ecdfdc17e37d10))
* **openspec:** propose version-the-sanctioned-merge-gate ([#246](https://github.com/nandohdc/bloodtrail/issues/246)) ([9854c90](https://github.com/nandohdc/bloodtrail/commit/9854c90ac4f78a1dabcc7a68ef3d5a32a4bf7a04))
* **openspec:** propose version-the-sanctioned-merge-gate ([#246](https://github.com/nandohdc/bloodtrail/issues/246)) ([38132b7](https://github.com/nandohdc/bloodtrail/commit/38132b788fde161153c7db1be79cf759f06e1d59))

## [0.6.0](https://github.com/nandohdc/bloodtrail/compare/v0.5.0...v0.6.0) (2026-09-05)


### Added

* **core:** provide root Makefile command surface ([#307](https://github.com/nandohdc/bloodtrail/issues/307)) ([7e62f64](https://github.com/nandohdc/bloodtrail/commit/7e62f64adc9d57bfa54adf2ea20a1c0dd866429d))
* **core:** provide root Makefile command surface ([#307](https://github.com/nandohdc/bloodtrail/issues/307)) ([6cfa167](https://github.com/nandohdc/bloodtrail/commit/6cfa16788efac7d41ab7f089ec965a25485c2e10))
* **governance:** implement assessment scaffolding generator and drift verification ([#303](https://github.com/nandohdc/bloodtrail/issues/303)) ([348cb0f](https://github.com/nandohdc/bloodtrail/commit/348cb0f34506f63582d078698aee879f5213c509))
* **governance:** implement assessment scaffolding generator and drift verification ([#303](https://github.com/nandohdc/bloodtrail/issues/303)) ([b22058c](https://github.com/nandohdc/bloodtrail/commit/b22058cc6683bcb331298299117c74ae8a230242))
* **sdk:** add provisional node binding ([#87](https://github.com/nandohdc/bloodtrail/issues/87)) ([6a3565b](https://github.com/nandohdc/bloodtrail/commit/6a3565b7893075fa46f487b54761d898a759870e))
* **sdk:** add provisional node binding ([#87](https://github.com/nandohdc/bloodtrail/issues/87)) ([bfd6802](https://github.com/nandohdc/bloodtrail/commit/bfd6802f229bc1b6abf197e4c6a7247d0e92e3f4))


### Fixed

* **ci:** address code review feedback on audit transport retry ([#286](https://github.com/nandohdc/bloodtrail/issues/286)) ([f88932e](https://github.com/nandohdc/bloodtrail/commit/f88932e778db3e987035b45cd3196314460747bd))
* **ci:** optimize critical path and retry audit transport ([304fefb](https://github.com/nandohdc/bloodtrail/commit/304fefb90359d7cac67e4f103778712054f91bba))
* **ci:** optimize critical path and retry audit transport ([#286](https://github.com/nandohdc/bloodtrail/issues/286)) ([d4de8a0](https://github.com/nandohdc/bloodtrail/commit/d4de8a0743385d8a97cbe0aba433be8d7764a7d9))
* **coverage:** enforce local thresholds and require coverage context ([#271](https://github.com/nandohdc/bloodtrail/issues/271)) ([e27395b](https://github.com/nandohdc/bloodtrail/commit/e27395b9d8223f8ac4616c37b6f61b273f6bc134))
* **coverage:** enforce local thresholds and require coverage context ([#271](https://github.com/nandohdc/bloodtrail/issues/271)) ([fdfde66](https://github.com/nandohdc/bloodtrail/commit/fdfde66f74b1bd936c064ef5a5d343dbcfdbf1e2))
* **cra:** skip unowned triggers when uniquely owned by other changes ([#260](https://github.com/nandohdc/bloodtrail/issues/260)) ([6dd4895](https://github.com/nandohdc/bloodtrail/commit/6dd4895f5322f111d70666a88c81d14b50a66fc9))
* **cra:** skip unowned triggers when uniquely owned by other changes ([#260](https://github.com/nandohdc/bloodtrail/issues/260)) ([30de797](https://github.com/nandohdc/bloodtrail/commit/30de797038a8e1c96181b9024276c1dcb6e403d7))
* **sdk:** scope governed local config assertions to exclude concurrent branch keys ([#265](https://github.com/nandohdc/bloodtrail/issues/265)) ([5595d8d](https://github.com/nandohdc/bloodtrail/commit/5595d8d655ae8c1498ea614e8b067b6f880bf925))
* **sdk:** scope governed local config assertions to exclude concurrent branch keys ([#265](https://github.com/nandohdc/bloodtrail/issues/265)) ([548b235](https://github.com/nandohdc/bloodtrail/commit/548b2352c10f52c15f9befc2083f264cd4c24b04))


### Documentation

* **adr:** record release versioning and tag model decision ([3285b34](https://github.com/nandohdc/bloodtrail/commit/3285b34a44564d0fd9f36a5d15de3c0a7a58bd01))
* **adr:** record release versioning and tag model decision ([04aa62d](https://github.com/nandohdc/bloodtrail/commit/04aa62d6bb106e936977fad31de27db1b8fe164a))
* **agents:** document task linkage and promotion rule for pr-producing cards ([#267](https://github.com/nandohdc/bloodtrail/issues/267)) ([05ddf6b](https://github.com/nandohdc/bloodtrail/commit/05ddf6b79adc76cef4ccaa28129f4e16bc832cd2))
* **agents:** document task linkage and promotion rule for pr-producing cards ([#267](https://github.com/nandohdc/bloodtrail/issues/267)) ([a7543c2](https://github.com/nandohdc/bloodtrail/commit/a7543c235f9d9e8c9055642b412b098acd29aa9d))
* **contributing:** document two-pr sequence for folding and archiving ([#262](https://github.com/nandohdc/bloodtrail/issues/262)) ([92810f1](https://github.com/nandohdc/bloodtrail/commit/92810f1a93c54f210b4210e430793867f9d5fda1))
* **contributing:** document two-pr sequence for folding and archiving ([#262](https://github.com/nandohdc/bloodtrail/issues/262)) ([1e2c78e](https://github.com/nandohdc/bloodtrail/commit/1e2c78e5d20a3d5a5206949dd7f4f4249ab70dc7))
* distinguish product loop from governance chains and reconcile ADR 0011 ([#304](https://github.com/nandohdc/bloodtrail/issues/304)) ([f6e9aff](https://github.com/nandohdc/bloodtrail/commit/f6e9afffef6ecf5a7e9a1ecc639fe80e984ce16c))
* distinguish product loop from governance chains and reconcile ADR 0011 ([#304](https://github.com/nandohdc/bloodtrail/issues/304)) ([0f33fa7](https://github.com/nandohdc/bloodtrail/commit/0f33fa741af005bba9159c7f01c59ef7278acb8b))
* **governance:** assess batch routine documentation updates ([#301](https://github.com/nandohdc/bloodtrail/issues/301)) ([a7fb260](https://github.com/nandohdc/bloodtrail/commit/a7fb26066fe3159700f3a1cf55eddc5555388067))
* **governance:** assess clarify fold and archive sequence ([#262](https://github.com/nandohdc/bloodtrail/issues/262)) ([e6bb612](https://github.com/nandohdc/bloodtrail/commit/e6bb612ee4f7cb336bf5dca17d72862590afce78))
* **governance:** assess cra skip unowned triggers ([#260](https://github.com/nandohdc/bloodtrail/issues/260)) ([a1e77de](https://github.com/nandohdc/bloodtrail/commit/a1e77def52e1c1493916e2bf8857fff565768086))
* **governance:** assess enforce coverage thresholds ([#271](https://github.com/nandohdc/bloodtrail/issues/271)) ([d0a951e](https://github.com/nandohdc/bloodtrail/commit/d0a951e990e4d6562af9c0b4f8ea14438c5bea7e))
* **governance:** assess exercise abbreviated assessment path ([#302](https://github.com/nandohdc/bloodtrail/issues/302)) ([73c9227](https://github.com/nandohdc/bloodtrail/commit/73c92274811c35c340b5617c65a6a7870fef4dd0))
* **governance:** assess generate assessment scaffolding ([#303](https://github.com/nandohdc/bloodtrail/issues/303)) ([0d6fb0b](https://github.com/nandohdc/bloodtrail/commit/0d6fb0bcb39d4d0622603500242117e76131f6a4))
* **governance:** assess resilient CI critical path and audit transport ([f3984a7](https://github.com/nandohdc/bloodtrail/commit/f3984a74815b036d2fa559874af30604af2c4860))
* **governance:** assess scoped governed local config assertion ([#265](https://github.com/nandohdc/bloodtrail/issues/265)) ([e0b6c72](https://github.com/nandohdc/bloodtrail/commit/e0b6c72688cfb97e0077d83608e0c39710fba85f))
* **governance:** decouple and batch routine documentation updates ([#301](https://github.com/nandohdc/bloodtrail/issues/301)) ([2844570](https://github.com/nandohdc/bloodtrail/commit/28445701efbb8d08f3f9e59d6a212209ad833475))
* **governance:** decouple and batch routine documentation updates ([#301](https://github.com/nandohdc/bloodtrail/issues/301)) ([297f1e3](https://github.com/nandohdc/bloodtrail/commit/297f1e3fccd5ed78965e147507faec2b734ab4eb))
* **openspec:** archive add-provisional-node-binding ([#87](https://github.com/nandohdc/bloodtrail/issues/87)) ([0006840](https://github.com/nandohdc/bloodtrail/commit/000684069e6bbd9e7598f2251b9bbd1a1fedf736))
* **openspec:** archive add-provisional-node-binding ([#87](https://github.com/nandohdc/bloodtrail/issues/87)) ([5d3b284](https://github.com/nandohdc/bloodtrail/commit/5d3b2848dcc7e2f8bbf3755072a38085bcff0800))
* **openspec:** archive batch-routine-documentation-updates ([fbf152e](https://github.com/nandohdc/bloodtrail/commit/fbf152ed344c4eb08e40e279c69bc36caa1275cc))
* **openspec:** archive batch-routine-documentation-updates ([71b4dd9](https://github.com/nandohdc/bloodtrail/commit/71b4dd943557ee7dcf35058a35c1f131ba4b3e60))
* **openspec:** archive clarify-fold-and-archive-sequence ([ce350e7](https://github.com/nandohdc/bloodtrail/commit/ce350e72c5e9a354bf108599744f8cd8c03f452c))
* **openspec:** archive clarify-fold-and-archive-sequence ([65c1b4b](https://github.com/nandohdc/bloodtrail/commit/65c1b4b051c476d05d567b682241548f33754dfb))
* **openspec:** archive cra-skip-unowned-triggers ([9d700db](https://github.com/nandohdc/bloodtrail/commit/9d700db25a3f5f227d1f3d77eec811cb754da8c3))
* **openspec:** archive cra-skip-unowned-triggers ([c3101df](https://github.com/nandohdc/bloodtrail/commit/c3101df40f103c439f36b40f3ebe64a71833453d))
* **openspec:** archive distinguish-product-loop-and-governance-chains ([8a85115](https://github.com/nandohdc/bloodtrail/commit/8a851153d1f5b3cd93987729303f8221f2ff2797))
* **openspec:** archive distinguish-product-loop-and-governance-chains ([a22ab15](https://github.com/nandohdc/bloodtrail/commit/a22ab15a3295f954f724c00a4de5ce87058bbdae))
* **openspec:** archive enforce-coverage-thresholds ([21bf0ca](https://github.com/nandohdc/bloodtrail/commit/21bf0caace88c4cbf53e96ee801da3eaa96dfe42))
* **openspec:** archive enforce-coverage-thresholds ([169230c](https://github.com/nandohdc/bloodtrail/commit/169230cc7ee622280619d4030c28bc1504c8a325))
* **openspec:** archive execute-node-24-matrix-and-pin-26 ([3b8ca18](https://github.com/nandohdc/bloodtrail/commit/3b8ca18407b85ed6c7b7a4cf848bd0b4548a9a49))
* **openspec:** archive execute-node-24-matrix-and-pin-26 ([48a4feb](https://github.com/nandohdc/bloodtrail/commit/48a4feb0c9d810ed450ad82cb6cdd3c1fc8b2dab))
* **openspec:** archive exercise-abbreviated-assessment-path ([5f33ddf](https://github.com/nandohdc/bloodtrail/commit/5f33ddf07ff93093e960fccfec333c2ee78b40b8))
* **openspec:** archive exercise-abbreviated-assessment-path ([663f5d5](https://github.com/nandohdc/bloodtrail/commit/663f5d5cb95ece7cf008dae49fbd36f10e72881b))
* **openspec:** archive extract-platform-neutral-core ([ddb456a](https://github.com/nandohdc/bloodtrail/commit/ddb456a5bc3a90097334994ff9bb3f0d622af1f1))
* **openspec:** archive extract-platform-neutral-core ([1779946](https://github.com/nandohdc/bloodtrail/commit/1779946ee0ce7ee7d4fe094a63a9ec180dbd66fd))
* **openspec:** archive generate-assessment-scaffolding ([bfeb3c0](https://github.com/nandohdc/bloodtrail/commit/bfeb3c0b1f4b37c228f5eb7e6e6a1c23448104c3))
* **openspec:** archive generate-assessment-scaffolding ([#303](https://github.com/nandohdc/bloodtrail/issues/303)) ([5d77687](https://github.com/nandohdc/bloodtrail/commit/5d776877a1a918d62825a9c7b058e43894d9e2bf))
* **openspec:** archive materialize-repository-topology ([a6f66a1](https://github.com/nandohdc/bloodtrail/commit/a6f66a10e37b6d8a8a617273dc3c7cce1fbf9991))
* **openspec:** archive materialize-repository-topology ([5e53d0e](https://github.com/nandohdc/bloodtrail/commit/5e53d0e8975c9ff15c3cda76f64e174b06587574))
* **openspec:** archive provide-root-command-surface ([cc7a614](https://github.com/nandohdc/bloodtrail/commit/cc7a61407ae2cb05559ca3e1cefc6d610d0e78de))
* **openspec:** archive provide-root-command-surface ([135cce8](https://github.com/nandohdc/bloodtrail/commit/135cce89020c57fb0ce46410adbb6a75ad6c8963))
* **openspec:** archive ratify-release-versioning-tag-model ([69235a0](https://github.com/nandohdc/bloodtrail/commit/69235a04847a96d23204dd68e710b5a62baa52ea))
* **openspec:** archive ratify-release-versioning-tag-model ([f025c10](https://github.com/nandohdc/bloodtrail/commit/f025c1036759d77c7afd8843c23d2e5e62a0c30e))
* **openspec:** archive resilient-ci-critical-path ([ed65d74](https://github.com/nandohdc/bloodtrail/commit/ed65d748cefe63e7f66398214b9057b676525c2e))
* **openspec:** archive resilient-ci-critical-path ([d775e90](https://github.com/nandohdc/bloodtrail/commit/d775e905ea60a1da7b89ab55b9690360303ec06f))
* **openspec:** archive scope-governed-local-config ([dcecabe](https://github.com/nandohdc/bloodtrail/commit/dcecabe02f53d4e1e02fee431826e51d6217a006))
* **openspec:** archive scope-governed-local-config ([3bed219](https://github.com/nandohdc/bloodtrail/commit/3bed219b478638e642d1e18861cdb9cc4353361a))
* **openspec:** fold add-provisional-node-binding into security-audit-sdk-node ([#87](https://github.com/nandohdc/bloodtrail/issues/87)) ([a0b3852](https://github.com/nandohdc/bloodtrail/commit/a0b3852be8830d1c881f8184d9113986a637d2c1))
* **openspec:** fold add-provisional-node-binding into security-audit-sdk-node ([#87](https://github.com/nandohdc/bloodtrail/issues/87)) ([4ad99be](https://github.com/nandohdc/bloodtrail/commit/4ad99be028c964f5051266b4bf1051f2b58a1a96))
* **openspec:** fold distinguish-product-loop-and-governance-chains delta into ci-topology spec ([6a387ae](https://github.com/nandohdc/bloodtrail/commit/6a387aeca93aa2c44dd021fbb16f90ea66ac20d2))
* **openspec:** fold distinguish-product-loop-and-governance-chains delta into ci-topology spec ([b6429e1](https://github.com/nandohdc/bloodtrail/commit/b6429e1867c715d30914cfd451e1d585fdb7cd8a))
* **openspec:** fold execute-node-24-matrix-and-pin-26 delta into ci-topology spec ([cb52d7b](https://github.com/nandohdc/bloodtrail/commit/cb52d7b4d8efdf094ce66d32608323584ca2d0fc))
* **openspec:** fold execute-node-24-matrix-and-pin-26 delta into ci-topology spec ([27bfb5a](https://github.com/nandohdc/bloodtrail/commit/27bfb5a6757b8a5aed8482998c4207dd97758747))
* **openspec:** fold extract-platform-neutral-core into security-audit-sdk-core ([643a067](https://github.com/nandohdc/bloodtrail/commit/643a06702bfbbe24987baa3a91155b4b4c530dfa))
* **openspec:** fold extract-platform-neutral-core into security-audit-sdk-core ([959d326](https://github.com/nandohdc/bloodtrail/commit/959d32660717651b960dff62c2cc2e6452fae00a))
* **openspec:** fold materialize-repository-topology into repository-topology ([73b7a47](https://github.com/nandohdc/bloodtrail/commit/73b7a47ce3fd0333dc13d0d56504905da0e23339))
* **openspec:** fold materialize-repository-topology into repository-topology ([7c0b065](https://github.com/nandohdc/bloodtrail/commit/7c0b0650d3e6986635d836c261ae66c94b016cf6))
* **openspec:** fold provide-root-command-surface delta into ci-topology spec ([c507335](https://github.com/nandohdc/bloodtrail/commit/c5073356d3c0996990001a8e67cb7204316c2c5f))
* **openspec:** fold provide-root-command-surface delta into ci-topology spec ([6e6663f](https://github.com/nandohdc/bloodtrail/commit/6e6663fc349ba502eddd2e38f68b75e5960f5eef))
* **openspec:** fold ratify-release-versioning-tag-model into release-versioning-tag-model ([133f735](https://github.com/nandohdc/bloodtrail/commit/133f7358f1128f034d976d0c3e560048a7bcca06))
* **openspec:** fold ratify-release-versioning-tag-model into release-versioning-tag-model ([21213aa](https://github.com/nandohdc/bloodtrail/commit/21213aa2b4b1db553c6bbb833589cc700344bf76))
* **openspec:** plan batch routine documentation updates ([#301](https://github.com/nandohdc/bloodtrail/issues/301)) ([19895e1](https://github.com/nandohdc/bloodtrail/commit/19895e11c54cb9d734962d83fa944c8e3d59e8ec))
* **openspec:** plan clarify fold and archive sequence ([#262](https://github.com/nandohdc/bloodtrail/issues/262)) ([25e0bc2](https://github.com/nandohdc/bloodtrail/commit/25e0bc28a1d45bf40947160fb6a43e7f5c943566))
* **openspec:** plan cra skip unowned triggers ([#260](https://github.com/nandohdc/bloodtrail/issues/260)) ([70c9813](https://github.com/nandohdc/bloodtrail/commit/70c9813760a3a6f959e9e314a886d57d4197a8e1))
* **openspec:** plan enforce coverage thresholds ([#271](https://github.com/nandohdc/bloodtrail/issues/271)) ([a55a588](https://github.com/nandohdc/bloodtrail/commit/a55a588dfa1a2afb5db20b6efecd6d6eb456008a))
* **openspec:** plan exercise abbreviated assessment path ([#302](https://github.com/nandohdc/bloodtrail/issues/302)) ([48f7fc2](https://github.com/nandohdc/bloodtrail/commit/48f7fc2f1e0fc3e0cc573d2409afc2eafccd6f13))
* **openspec:** plan generate assessment scaffolding ([#303](https://github.com/nandohdc/bloodtrail/issues/303)) ([9bc77eb](https://github.com/nandohdc/bloodtrail/commit/9bc77ebd5ccbbc6b9162799330f8a1f256631941))
* **openspec:** plan resilient CI critical path and audit transport ([d0e9e7d](https://github.com/nandohdc/bloodtrail/commit/d0e9e7dd847f67966c5dbf23ba798cd94ccdc0c9))
* **openspec:** plan scoped governed local config assertion ([#265](https://github.com/nandohdc/bloodtrail/issues/265)) ([c28c30c](https://github.com/nandohdc/bloodtrail/commit/c28c30cfb22fa73d6c464c3915f4d618194792b9))
* **openspec:** propose add-provisional-node-binding ([#87](https://github.com/nandohdc/bloodtrail/issues/87)) ([e44ac60](https://github.com/nandohdc/bloodtrail/commit/e44ac601644b918ea8f248b7e0d3d9a6a7bebd05))
* **openspec:** propose add-provisional-node-binding ([#87](https://github.com/nandohdc/bloodtrail/issues/87)) ([b137fd7](https://github.com/nandohdc/bloodtrail/commit/b137fd73738340291655ed4609249ff054aa6ad8))
* **openspec:** propose extract-platform-neutral-core ([45ee0e5](https://github.com/nandohdc/bloodtrail/commit/45ee0e55c6f8bc5bd934f3623af75ee7d0c90bd9))
* **openspec:** propose extract-platform-neutral-core ([48fa235](https://github.com/nandohdc/bloodtrail/commit/48fa2350d29ae7c59c45bf71dc10dabf17b3daef))
* **openspec:** propose materialize-repository-topology ([698921c](https://github.com/nandohdc/bloodtrail/commit/698921c81253ac5ce3d2948d908b20e72b146b26))
* **openspec:** propose materialize-repository-topology ([afa96af](https://github.com/nandohdc/bloodtrail/commit/afa96af03635768510ca610c3fb6da2348d6831c))
* **openspec:** propose ratify-release-versioning-tag-model ([5e61f57](https://github.com/nandohdc/bloodtrail/commit/5e61f5740dcaed00995a17259e77deea4dfb8b04))
* **openspec:** record assessment for distinguish-product-loop-and-governance-chains ([ed45457](https://github.com/nandohdc/bloodtrail/commit/ed454575b1f0c18a9bcf2c42e3b3a4f68c352793))
* **openspec:** record governed implementation paths in extract-platform-neutral-core assessment ([#86](https://github.com/nandohdc/bloodtrail/issues/86)) ([0f784e3](https://github.com/nandohdc/bloodtrail/commit/0f784e3f3377174a803ab4a3d50b04bfef7b5b64))
* **specs:** fold batch-routine-documentation-updates deltas into change-governance ([5fdd528](https://github.com/nandohdc/bloodtrail/commit/5fdd5285feeed09a716548b9d5f9e20a70078f26))
* **specs:** fold batch-routine-documentation-updates deltas into change-governance ([532a00e](https://github.com/nandohdc/bloodtrail/commit/532a00eb8966556b6610dfb1a9b1dce0d87f01e8))
* **specs:** fold cra-skip-unowned-triggers deltas into contract-reuse-assessment ([f1d00a9](https://github.com/nandohdc/bloodtrail/commit/f1d00a983a6ae331e0430d783d7f364b8f360eb9))
* **specs:** fold cra-skip-unowned-triggers deltas into contract-reuse-assessment ([f174297](https://github.com/nandohdc/bloodtrail/commit/f17429788c2210fd100f6d31dcb1cec14583ef78))
* **specs:** fold enforce-coverage-thresholds deltas into ci-topology ([ee0efe7](https://github.com/nandohdc/bloodtrail/commit/ee0efe75ae8fe33d0977433d217ef3851ce968dc))
* **specs:** fold enforce-coverage-thresholds deltas into ci-topology ([ac987d6](https://github.com/nandohdc/bloodtrail/commit/ac987d6c4b52abd59650d59bc7a8508c665079ad))
* **topology:** materialize [#83](https://github.com/nandohdc/bloodtrail/issues/83) topology documentation ([2e2e88b](https://github.com/nandohdc/bloodtrail/commit/2e2e88bd471666999aeab08b0c7b04b287153fa1))
* **topology:** materialize [#83](https://github.com/nandohdc/bloodtrail/issues/83) topology documentation ([f7352e2](https://github.com/nandohdc/bloodtrail/commit/f7352e2848beb2a8495e1172d3a9128c74d7cfc5))

## [0.5.0](https://github.com/nandohdc/bloodtrail/compare/v0.4.0...v0.5.0) (2026-09-03)


### Added

* **security-audit-sdk-core:** land duplicate-core diagnostic ([#79](https://github.com/nandohdc/bloodtrail/issues/79)) ([84ddce7](https://github.com/nandohdc/bloodtrail/commit/84ddce7db58cc7d3aa6d01f8697d7e28a98f581b))
* **security-audit-sdk-core:** land duplicate-core diagnostic ([#79](https://github.com/nandohdc/bloodtrail/issues/79)) ([069630c](https://github.com/nandohdc/bloodtrail/commit/069630c981300896034f310793efdde5e65d53a8))


### Fixed

* **security-audit-sdk-core:** resolve sonar and codescene findings ([#79](https://github.com/nandohdc/bloodtrail/issues/79)) ([cb04f90](https://github.com/nandohdc/bloodtrail/commit/cb04f901066627e72501f1785cd124064fee4abe))


### Documentation

* **adr:** record multi-package CI topology decision ([286927e](https://github.com/nandohdc/bloodtrail/commit/286927ed14873de2a9a6520e59be6510e05ed4a3))
* **adr:** record multi-package CI topology decision ([777952a](https://github.com/nandohdc/bloodtrail/commit/777952a2e5e2f4957ca7a16dc95f7077ba707092))
* **openspec:** archive implement-duplicate-core-diagnostic ([231f9e1](https://github.com/nandohdc/bloodtrail/commit/231f9e1626fa96334dd2427724f5b4e930e8b598))
* **openspec:** archive implement-duplicate-core-diagnostic ([b26c363](https://github.com/nandohdc/bloodtrail/commit/b26c363e6a699c9a97249c927bede37b2eef084c))
* **openspec:** archive ratify-ci-topology ([6b94ee6](https://github.com/nandohdc/bloodtrail/commit/6b94ee6f8d92193ae73e4df61223dc22c425a371))
* **openspec:** archive ratify-ci-topology ([f107155](https://github.com/nandohdc/bloodtrail/commit/f107155d41a90e27ffe2dd11af7e286df084a1af))
* **openspec:** fold ci-topology delta into canonical spec ([d5024f2](https://github.com/nandohdc/bloodtrail/commit/d5024f29e5266083194a2c3fccab323d7621be9f))
* **openspec:** fold ci-topology delta into canonical spec ([a3a541e](https://github.com/nandohdc/bloodtrail/commit/a3a541e3a50c688b1760e29b92ab16f46bf97934))
* **openspec:** fold implement-duplicate-core-diagnostic into security-audit-sdk-core ([3be942c](https://github.com/nandohdc/bloodtrail/commit/3be942c4197323885442ee1fa4ddeaefb9b3a0dc))
* **openspec:** fold implement-duplicate-core-diagnostic into security-audit-sdk-core ([60f717c](https://github.com/nandohdc/bloodtrail/commit/60f717ca1ee0f57b283a82f0fcc19774f2c3848e))
* **openspec:** propose ratify-ci-topology ([e35e3e9](https://github.com/nandohdc/bloodtrail/commit/e35e3e9381067e16d182c56aa686c404c5019d4d))
* **openspec:** propose ratify-ci-topology ([2736ad9](https://github.com/nandohdc/bloodtrail/commit/2736ad9e79fc1f24fb76504a5f85f264cb3bbf73))

## [0.4.0](https://github.com/nandohdc/bloodtrail/compare/v0.3.0...v0.4.0) (2026-09-03)


### Added

* **governance:** activate design-pattern governance ([ee6fb3c](https://github.com/nandohdc/bloodtrail/commit/ee6fb3c31e1297dab6a5e19e66b7106b3ed83809))
* **governance:** add contract reuse assessment checker and CI integration ([739bcc4](https://github.com/nandohdc/bloodtrail/commit/739bcc47573009615f1171e57ca6bfd3257adfa8))
* **governance:** add contract reuse assessment checker and CI integration ([8c28a6e](https://github.com/nandohdc/bloodtrail/commit/8c28a6e2dd881a1f8cca94bb2edfd49881d5c70c))
* **governance:** add contract reuse schema validation ([67882a1](https://github.com/nandohdc/bloodtrail/commit/67882a1c34bd4348e11b0e6aaa3c507d5a896442))
* **governance:** add contract reuse schema validation ([fa30bb9](https://github.com/nandohdc/bloodtrail/commit/fa30bb9fef08dbe421217669b6b9a0875e300fb3))
* **governance:** add governed landing and activation implementation plan ([1fc7060](https://github.com/nandohdc/bloodtrail/commit/1fc70600098604d91a16cc8098b485752bb47275))
* **governance:** add recovery and activation implementation plan ([62e0975](https://github.com/nandohdc/bloodtrail/commit/62e0975e02a6e4fe0e004900d8311ab4eec5393b))
* **governance:** classify every tracked repository path ([6e9adb5](https://github.com/nandohdc/bloodtrail/commit/6e9adb5d10957b36bec015ddfb0e96c2cb5d700b))
* **governance:** classify every tracked repository path ([e12a3c5](https://github.com/nandohdc/bloodtrail/commit/e12a3c5b8c15ced1f96a7d9dafd0e75c4a254451)), closes [#202](https://github.com/nandohdc/bloodtrail/issues/202)
* **governance:** establish design-pattern governance ([a2ce4d8](https://github.com/nandohdc/bloodtrail/commit/a2ce4d8983b385e3ea06685780bd436d99dbc3c3))
* **governance:** establish design-pattern governance ([c571927](https://github.com/nandohdc/bloodtrail/commit/c5719279b9f74c1aa1a56bc1630632626e9f3bd9))
* **governance:** finalize design-pattern governance lifecycle ([502fa92](https://github.com/nandohdc/bloodtrail/commit/502fa92da3788f0c3f299fe46491e434d655d1c6))
* **governance:** reject incomplete archive relocations ([9faf485](https://github.com/nandohdc/bloodtrail/commit/9faf485f9b075da7308cf46a82e200dcc61ac447))
* **governance:** reject incomplete archive relocations ([3f872be](https://github.com/nandohdc/bloodtrail/commit/3f872be7a145e4e9c386951ca425879a3e17adc7))
* **governance:** update assessment and policy files to include new paths and enhance test assertions ([5fd0258](https://github.com/nandohdc/bloodtrail/commit/5fd0258321d1304f4d2f7aba8d60c0c0de570343))
* **sdk:** reject undeclared platform coupling in the scope gate ([48b8a16](https://github.com/nandohdc/bloodtrail/commit/48b8a16d89e6fb60685469858601d4c568dccfa3))
* **sdk:** reject undeclared platform coupling in the scope gate ([261657e](https://github.com/nandohdc/bloodtrail/commit/261657ee872bdad64db0bf5a4e77051942313ffd))
* **sdk:** reject undeclared runtime imports in the dependency gate ([c98132c](https://github.com/nandohdc/bloodtrail/commit/c98132c89e928f8b59562a1344c342facbde465d))
* **sdk:** reject undeclared runtime imports in the dependency gate ([ede4453](https://github.com/nandohdc/bloodtrail/commit/ede4453099054c9eb7c1f2eda7e6303ec44933d5))
* **sdk:** verify packed artifact completeness in the package gate ([becfa36](https://github.com/nandohdc/bloodtrail/commit/becfa3660e9b4b7586292661aa6de011854ab17e))
* **sdk:** verify packed artifact completeness in the package gate ([836a2bd](https://github.com/nandohdc/bloodtrail/commit/836a2bd88811ffa0bcf63e3164041540d900417e))


### Fixed

* **ci:** upload Codecov test results correctly ([c6a4b74](https://github.com/nandohdc/bloodtrail/commit/c6a4b74c2d66ac8799b923c28a84dc90d6dddf42))
* **ci:** upload Codecov test results correctly ([533a423](https://github.com/nandohdc/bloodtrail/commit/533a42303015ebe53803e39d3bea8bb5205eaa06))
* **governance:** bind dual-check disagreement acceptance to one signed record ([bf022f6](https://github.com/nandohdc/bloodtrail/commit/bf022f675a2ed9e70ad415f67d9325fd57513137))
* **governance:** bind the signed record to this change's own commits ([0bab870](https://github.com/nandohdc/bloodtrail/commit/0bab8701da4a8d91ccb194a5fcfc3de6af12ec98))
* **governance:** bundle CRA evaluation pipeline into a context object ([7afddf3](https://github.com/nandohdc/bloodtrail/commit/7afddf3b4d85ac3b9238cf77606970f69c667342))
* **governance:** classify context-map documentation paths ([f697ccc](https://github.com/nandohdc/bloodtrail/commit/f697ccc30edb75b98d0b09bfae91ebb359cf8f69))
* **governance:** classify generated agent instructions ([f6e1110](https://github.com/nandohdc/bloodtrail/commit/f6e1110e5b6dd0524c9944e4e612ec39de1928b9))
* **governance:** classify root agent instructions ([874fe25](https://github.com/nandohdc/bloodtrail/commit/874fe253f83937dba0996178c4c8c1aad82d7bdf))
* **governance:** complete empty range context ([f720e89](https://github.com/nandohdc/bloodtrail/commit/f720e898d6f48c2612c127ff32f61bb7375fa9ac))
* **governance:** decouple verification fixtures from the governance change lifecycle ([ea5cbc3](https://github.com/nandohdc/bloodtrail/commit/ea5cbc32288e74caaf7801d654ba1726139f0328))
* **governance:** decouple verification fixtures from the governance change lifecycle ([e5b5814](https://github.com/nandohdc/bloodtrail/commit/e5b5814351f108053178a2515cc0c9be3484b2b0))
* **governance:** distinguish empty range summary ([c3377d4](https://github.com/nandohdc/bloodtrail/commit/c3377d478aaab439780cdf91f1b2b26f65be2421))
* **governance:** enforce signed-review freshness ([fbbebe7](https://github.com/nandohdc/bloodtrail/commit/fbbebe7917390f10f506ba22f28e990346b9518a))
* **governance:** keep disposable fixtures free of the live activation record ([5973c76](https://github.com/nandohdc/bloodtrail/commit/5973c767a2bec815410e05a2b711fc8ed4a85f75))
* **governance:** keep disposable fixtures free of the live activation record ([1199608](https://github.com/nandohdc/bloodtrail/commit/11996085a55ecb0ba627532ea67558793064d21c))
* **governance:** recognize byte-identical archive relocations in the association perimeter ([0b28c91](https://github.com/nandohdc/bloodtrail/commit/0b28c91b829e615e2588c58029e6e2eeea6160e6))
* **governance:** recognize byte-identical archive relocations in the association perimeter ([fcd0bf6](https://github.com/nandohdc/bloodtrail/commit/fcd0bf6b52f3dc5c8df3f4772a65cfe682e54d86))
* **governance:** reduce complexity in archive-relocation ownership ([683a815](https://github.com/nandohdc/bloodtrail/commit/683a815ac169e952f6e3be593f5374911a0e4f17))
* **governance:** register the bundle-validator-runtime-helpers record inventory ([383f326](https://github.com/nandohdc/bloodtrail/commit/383f326ad8c684d984a531079bd4ed09aa4fb564))
* **governance:** remove unused CRA checker bindings ([b0ccbdb](https://github.com/nandohdc/bloodtrail/commit/b0ccbdb88c892790ba0e94cdcff69cf6731ed036))
* **governance:** report empty design-pattern ranges ([9085dde](https://github.com/nandohdc/bloodtrail/commit/9085dde9824e30fc5f2d69e54fe287aafe490e3a))
* **governance:** resolve analysis findings and evidence ([eed4c4d](https://github.com/nandohdc/bloodtrail/commit/eed4c4d2562d2f57d6e5cfaa477c406336add5a7))
* **governance:** restructure CRA checker for the CodeScene delta gate ([8b8ccad](https://github.com/nandohdc/bloodtrail/commit/8b8ccad6042987508d51f3b2ae2d3cc5312f28ef))
* **governance:** retire the local-instruction grandfathering entry ([6ea3b5c](https://github.com/nandohdc/bloodtrail/commit/6ea3b5c1e3492c1db5d834e7b75499f1add84569))
* **governance:** retire the local-instruction grandfathering entry ([19afaa7](https://github.com/nandohdc/bloodtrail/commit/19afaa73fe01a734a6371b94b274ec9f2466c5d4))
* **governance:** stop counting an inherited activation record as introduced ([fb17323](https://github.com/nandohdc/bloodtrail/commit/fb17323ab3e57d71e99e9126faaf33c5efa66b50))
* **governance:** stop counting an inherited activation record as introduced ([ce692b2](https://github.com/nandohdc/bloodtrail/commit/ce692b2b26cceedc7af3e645258f2d3993906e2e))
* **openspec:** add missing final newlines to authority-scope proposal ([#77](https://github.com/nandohdc/bloodtrail/issues/77)) ([3124b4a](https://github.com/nandohdc/bloodtrail/commit/3124b4a09a38514aa996759d97f51d6cefd82d71))
* restore the final newline on .gitignore ([#156](https://github.com/nandohdc/bloodtrail/issues/156)) ([d22d6b7](https://github.com/nandohdc/bloodtrail/commit/d22d6b74702a491d86ca4643fe73a682aea59cb3))
* **sdk:** admit bounded terminal named retries ([03a9328](https://github.com/nandohdc/bloodtrail/commit/03a9328226b83c93cac82e6c664c9400db63d3f2))
* **sdk:** admit bounded terminal named retries ([6ccdfa0](https://github.com/nandohdc/bloodtrail/commit/6ccdfa0221842437c1414f7f169f6a013455740f))
* **sdk:** avoid explicit process exit in package gate ([70b6cd6](https://github.com/nandohdc/bloodtrail/commit/70b6cd65329e916ad46cf5a49df54a6c356cbaf8))
* **sdk:** avoid recursive spread and use safe bounds formatting ([c319289](https://github.com/nandohdc/bloodtrail/commit/c319289100465ff1185b5d0489c45d1e79792a99))
* **sdk:** avoid spread recursion and use raw regex in tests ([60314e7](https://github.com/nandohdc/bloodtrail/commit/60314e76308ed6613c53cd723578ef0cdbb1bc2a))
* **sdk:** balance CodeScene complexity and Sonar method limits ([deb9d68](https://github.com/nandohdc/bloodtrail/commit/deb9d6855c58485686746d4016adbd06b068e9db))
* **sdk:** bundle validator runtime helpers and formats for production-only installs ([1786eeb](https://github.com/nandohdc/bloodtrail/commit/1786eeb7edb5fd7f3efbe6a275485a59e8d6afb6))
* **sdk:** bundle validator runtime helpers and formats for production-only installs ([9b33658](https://github.com/nandohdc/bloodtrail/commit/9b336582b2a8b436dc497b9a0726c4de593c1b01))
* **sdk:** cache lowercased manifest exports string in check-scope ([6b9af71](https://github.com/nandohdc/bloodtrail/commit/6b9af7177766a7734695deb21f89ff853037039f))
* **sdk:** close fail-open holes in the platform coupling walker ([0da15f6](https://github.com/nandohdc/bloodtrail/commit/0da15f60a9d6ea7596227b238ac4a73a87fc2413))
* **sdk:** decompose bounded retry admission precheck ([ea13d12](https://github.com/nandohdc/bloodtrail/commit/ea13d12547428b7d55e1f0374688e2d0e35aca1e))
* **sdk:** drop deprecated isTypeOnly and index-based last-element access ([ff677ff](https://github.com/nandohdc/bloodtrail/commit/ff677ff0f38567955bf8ae5b07b782926805da79))
* **sdk:** drop unused readdirSync import from packed-consumer test ([fbfa2ae](https://github.com/nandohdc/bloodtrail/commit/fbfa2ae56109f3fccbd5f5d570477c2f81dba0d5))
* **sdk:** eliminate duplication across scope check and coupling policy ([b5c84da](https://github.com/nandohdc/bloodtrail/commit/b5c84da68818266dfa4ccfe60989f6f8b72bbb8c))
* **sdk:** encapsulate positive mutation assertions into single test block ([233e889](https://github.com/nandohdc/bloodtrail/commit/233e889daec9c07530bbd1974f3669830488dd77))
* **sdk:** exempt the contract build-toolchain lockfile from the frozen prefix ([a49582c](https://github.com/nandohdc/bloodtrail/commit/a49582c74d1ca93ce7205bf09ff1c270605fe8e8))
* **sdk:** exempt the contract build-toolchain lockfile from the frozen prefix ([fa3574d](https://github.com/nandohdc/bloodtrail/commit/fa3574d74b305bb13fb944f64d5ccfdc9f4f9cd4))
* **sdk:** fix optional chaining comparisons and exports null-check for Sonar ([0a4b442](https://github.com/nandohdc/bloodtrail/commit/0a4b442d9755bb94fb4e1a679aecc0fc39002b9c))
* **sdk:** flatten bundled validator branching within codescene thresholds ([201829c](https://github.com/nandohdc/bloodtrail/commit/201829c1aa200ad0b24259c7bef1eceabf5c1918))
* **sdk:** format coupling diagnostics consistently and align test regex matching ([fb78472](https://github.com/nandohdc/bloodtrail/commit/fb7847221d3afbc2405cf34d3f971f2102ef1c9c))
* **sdk:** group package inventory options ([fc41366](https://github.com/nandohdc/bloodtrail/commit/fc41366f0e9a6340b2cb8793fd6df8a7a66335a9))
* **sdk:** guard property access on AST node unions and sanitize chmod test permissions ([3673bc8](https://github.com/nandohdc/bloodtrail/commit/3673bc85ffc71734ffd52e9f2add39fcdd58ce2b))
* **sdk:** reconcile CodeScene and Sonar static analysis requirements ([ecd587e](https://github.com/nandohdc/bloodtrail/commit/ecd587e1de8f086d54c5999bc509f2a56ef14201))
* **sdk:** reduce class methods and guard isTypeOnly property access for Sonar ([90512c4](https://github.com/nandohdc/bloodtrail/commit/90512c4a25e1e2b13efb641ccc5ccdc7b06071f6))
* **sdk:** reduce packed completeness control complexity ([f64b1d0](https://github.com/nandohdc/bloodtrail/commit/f64b1d0df978a56e6c7bf460c46891099a340f29))
* **sdk:** remove Object.freeze on Set instance and simplify import pattern ([a57509f](https://github.com/nandohdc/bloodtrail/commit/a57509f53f752e05d813ea642d490a05a5794f4f))
* **sdk:** remove uncoverable catalog-miss branch flagged by patch coverage ([ba781e1](https://github.com/nandohdc/bloodtrail/commit/ba781e13fa9a532a7aacc6bb77a2636efe32f6d3))
* **sdk:** require cataloged reason context in generated named inputs ([c8c6e9f](https://github.com/nandohdc/bloodtrail/commit/c8c6e9f98755f645b0ece45dc617de86d57815dc))
* **sdk:** require cataloged reason context in generated named inputs ([877d77f](https://github.com/nandohdc/bloodtrail/commit/877d77f1b3fef8dcbbf292cb91c495ea3a179547))
* **sdk:** restructure bundled validators within analyzer branch thresholds ([f96cf10](https://github.com/nandohdc/bloodtrail/commit/f96cf102ac2c29ffcd17cd0363d3ed7154643a4a))
* **sdk:** reuse verified package command runner ([50efcb0](https://github.com/nandohdc/bloodtrail/commit/50efcb0725a3266fefe0349d36c400896ff78d9f))
* **sdk:** satisfy Sonar diagnostic encoding rules ([7024d59](https://github.com/nandohdc/bloodtrail/commit/7024d59032729a3cbc30c7ba5a904d7b4c726a0f))
* **sdk:** satisfy Sonar packed diagnostics rules ([6cbcbff](https://github.com/nandohdc/bloodtrail/commit/6cbcbff55f9f53efaf2363af0a17f02f201ddfe1))
* **sdk:** simplify shipped-import policy conditionals ([1bb07e6](https://github.com/nandohdc/bloodtrail/commit/1bb07e6848485e38258d0c7ec57432dca1575863))
* **sdk:** simplify type only declaration kind check ([6c447c3](https://github.com/nandohdc/bloodtrail/commit/6c447c3b4ffaafbd05a7cd0f8091f86ab9c5ff5c))
* **sdk:** simplify violation object creation to match shipped-import-policy ([b2a4473](https://github.com/nandohdc/bloodtrail/commit/b2a4473d5802af5711cebb9a56e92b6ad9c1c71e))
* **sdk:** unify function scope statements walk and eliminate redundant sub-scopes ([cbf68c7](https://github.com/nandohdc/bloodtrail/commit/cbf68c7389e4b63e72615ac00348da2dd928ac65))
* **sdk:** update regex, diagnostics and octal permissions for Sonar compliance ([91ce1a9](https://github.com/nandohdc/bloodtrail/commit/91ce1a9b930eb6b055a1cd6a854b0b7d47c08566))
* **sdk:** use String.raw for the validator collision-check pattern ([f3f0c5e](https://github.com/nandohdc/bloodtrail/commit/f3f0c5eda8348bef6e3c34f3672d54fe12ab2e6a))


### Security

* **security-audit-sdk-core:** formalize bounded module-copy authority scope ([15ba01e](https://github.com/nandohdc/bloodtrail/commit/15ba01ecba3514dc3266bc68374294edbc9d118f))


### Documentation

* **adr:** record the spec-fold and governance-verification decisions ([0454741](https://github.com/nandohdc/bloodtrail/commit/0454741e8b2422a1d1c8d54f19a0065cbd5bdd21))
* **adr:** renumber sdk-core authority scope ADR to 0010 ([e607786](https://github.com/nandohdc/bloodtrail/commit/e6077866696df532d83cdd1cf11fec238f9b052e))
* **adr:** renumber sdk-core authority scope ADR to 0010 ([5a3328a](https://github.com/nandohdc/bloodtrail/commit/5a3328ae2f0dc5d6e5f0ff7b405b4bfa6d3f7eda))
* **agents:** correct the binding review verdict rule ([185f098](https://github.com/nandohdc/bloodtrail/commit/185f0985cc5305ba4416a5ec482f9db596880ed5))
* **agents:** correct the binding review verdict rule ([d58c4e6](https://github.com/nandohdc/bloodtrail/commit/d58c4e685b1e111d59c85f18d175b4745a4ed955))
* **agents:** record the autonomous orchestration contract ([64af271](https://github.com/nandohdc/bloodtrail/commit/64af27169110a12b314aebcec19eb0b8f3e6090b))
* **agents:** track and align the agent skills operating documents ([cd91b46](https://github.com/nandohdc/bloodtrail/commit/cd91b46cc0e24a3e705db113d154802fece78030))
* **agents:** track and align the agent skills operating documents ([d6a2b66](https://github.com/nandohdc/bloodtrail/commit/d6a2b6630384fd69fb8c978274f5938fd108bec0))
* **agents:** warn that --required hides checks that never ran ([7eedd64](https://github.com/nandohdc/bloodtrail/commit/7eedd64cefea378a5f743744957a03b8aded6eaa))
* **agents:** warn that --required hides checks that never ran ([7d577e5](https://github.com/nandohdc/bloodtrail/commit/7d577e559fd3a52376bdde207b1cdf0f6fdfab43))
* correct the required CI check list ([7ef973e](https://github.com/nandohdc/bloodtrail/commit/7ef973ee81b661c8c6101534ef977ce9aef2210b))
* correct the required CI check list ([a7a494a](https://github.com/nandohdc/bloodtrail/commit/a7a494a175af1524130f7bfb80dd1273415bd2dd))
* **governance:** assess Codecov test-results fix ([72c1109](https://github.com/nandohdc/bloodtrail/commit/72c110918942f45ac142e075a46835b98b6a584f))
* **governance:** assess spec-fold coverage keeper ([78b6231](https://github.com/nandohdc/bloodtrail/commit/78b62316561c3cea61d7bbbb26c2c06d68d95897))
* **governance:** assess validator packaging policy decision record ([ba2d586](https://github.com/nandohdc/bloodtrail/commit/ba2d5869b65e6f4cc63f9c05d7738bff589efed7))
* **governance:** assess validator runtime helper bundling ([ffc374a](https://github.com/nandohdc/bloodtrail/commit/ffc374ac61c25a1bd153de444a6de8bed61771dd))
* **governance:** associate Codecov workflow fix ([117a7a9](https://github.com/nandohdc/bloodtrail/commit/117a7a93929a51cfcb17c190fb727a6e6c4f2656))
* **governance:** drop the regression count from the evidence packet ([5ab9811](https://github.com/nandohdc/bloodtrail/commit/5ab9811a470f911117b09986a3c0cec08bb450e3))
* **governance:** re-sign generated instruction classification ([b7bdb6f](https://github.com/nandohdc/bloodtrail/commit/b7bdb6fb0e2ddc35b6ee786370996e6a0e2a392e))
* **governance:** re-sign governance cleanup ([0e3f6b3](https://github.com/nandohdc/bloodtrail/commit/0e3f6b33a1613dcff303843ff21ee915e1a897e5))
* **governance:** re-sign the activation-preview fix ([bc4f890](https://github.com/nandohdc/bloodtrail/commit/bc4f89071e7aac9e6892af66ea37d14ad8d66971))
* **governance:** re-sign the dual-check acceptance cycle ([ff54b36](https://github.com/nandohdc/bloodtrail/commit/ff54b3650c65a291439414b26cfd256c62f7e154))
* **governance:** re-sign the fixture-isolation fix ([1379a26](https://github.com/nandohdc/bloodtrail/commit/1379a26a263645216bf7f5a3cd29b798b62803f6))
* **governance:** record design-pattern governance decision ([f53a071](https://github.com/nandohdc/bloodtrail/commit/f53a07115e91da1fc4f0ae7469d5899b1bd5afa4))
* **governance:** record landing merge commits ([5e732c1](https://github.com/nandohdc/bloodtrail/commit/5e732c163f3c3a88586d1370e3779d725a6cb7a5))
* **governance:** sign the design-pattern governance archive-relocation repair ([5942ce7](https://github.com/nandohdc/bloodtrail/commit/5942ce78db1036717f1ae80f03374ccafc0816c6))
* **governance:** sign the design-pattern governance complexity refactor ([a8592f7](https://github.com/nandohdc/bloodtrail/commit/a8592f7b852e220d1e960aa89bd69dfe4cceacee))
* **governance:** sign the design-pattern governance finalization ([3f03b72](https://github.com/nandohdc/bloodtrail/commit/3f03b720a0f23edbe8f1b47d878739d021ce68cf))
* **governance:** sign the design-pattern governance fixture-lifecycle decoupling ([7e24748](https://github.com/nandohdc/bloodtrail/commit/7e247487071e6d2d3264d892557979e373c4447e))
* **governance:** sign the replacement technical commit ([0287b2b](https://github.com/nandohdc/bloodtrail/commit/0287b2b076b7fd181f347e3cc350812f971e2469))
* **governance:** sign the validator runtime helper bundling ([46d3387](https://github.com/nandohdc/bloodtrail/commit/46d3387966f2be3e4420d0535fbeaacdfe10cbb8))
* **governance:** sign the validator runtime helper bundling ([ebf6ccf](https://github.com/nandohdc/bloodtrail/commit/ebf6ccf5e3cfb63ca64e0e778e5278bc723632af))
* **hermes:** add planning notes for issue 67 and 68 lifecycle ([6056ded](https://github.com/nandohdc/bloodtrail/commit/6056ded9bfcf6e945ae21491a5cb71ac85c3e622))
* **hermes:** add planning notes for issue 67 and 68 lifecycle ([66bbeea](https://github.com/nandohdc/bloodtrail/commit/66bbeea0b1a881ada6ad75bf5444b22fa90ec4bb))
* **hermes:** add PR 157 recovery plan ([12e5d77](https://github.com/nandohdc/bloodtrail/commit/12e5d7727e4587b39d71defe3f99719326ed26c8))
* **hermes:** add the issue 69 lifecycle plan ([745220d](https://github.com/nandohdc/bloodtrail/commit/745220d585c89cc69ba2bb1f994155ab50d40c64))
* **hermes:** document OpenSpec skill discovery ([11dff53](https://github.com/nandohdc/bloodtrail/commit/11dff538784a41f87a0f1694b28aa9f0bf634613))
* **openspec:** account for terminal retry scope control ([859b1bf](https://github.com/nandohdc/bloodtrail/commit/859b1bf7bd0319d2291de17e89486b393124d81d))
* **openspec:** acknowledge the documentation_only widening in the assessment ([d283e2d](https://github.com/nandohdc/bloodtrail/commit/d283e2d30ece70814cf0efb39603be396cfab62d)), closes [#202](https://github.com/nandohdc/bloodtrail/issues/202)
* **openspec:** align shipped-import parser assurance ([86e5d1f](https://github.com/nandohdc/bloodtrail/commit/86e5d1fe388818d911bdf1fcfcbc9e6a04c897fe))
* **openspec:** archive align-agent-skills-pointers ([cdae6a5](https://github.com/nandohdc/bloodtrail/commit/cdae6a5f679b66005e14acdc7a9e3046838fc9c8))
* **openspec:** archive align-agent-skills-pointers ([7dfb8b6](https://github.com/nandohdc/bloodtrail/commit/7dfb8b68cffad26c257d967c858e0888817a2210))
* **openspec:** archive bundle-validator-runtime-helpers ([9e9d518](https://github.com/nandohdc/bloodtrail/commit/9e9d518d9f159ccc038d5390797823d759ec6935))
* **openspec:** archive bundle-validator-runtime-helpers (+ spec-fold coverage keeper) ([f94b34f](https://github.com/nandohdc/bloodtrail/commit/f94b34f00e2a0423a2175fd6482c00294f111c90))
* **openspec:** archive classify-unclassified-governance-paths ([d991b56](https://github.com/nandohdc/bloodtrail/commit/d991b562683298c1e476f23d418993f6813cbf11))
* **openspec:** archive classify-unclassified-governance-paths ([9019d2f](https://github.com/nandohdc/bloodtrail/commit/9019d2f5259ff50bd5558d806a596912e59f22ac)), closes [#202](https://github.com/nandohdc/bloodtrail/issues/202)
* **openspec:** archive contract-reuse-assessment ([e661d2f](https://github.com/nandohdc/bloodtrail/commit/e661d2fa341c8fd5546fad62a8731180be2bd5e7))
* **openspec:** archive contract-reuse-assessment ([8c72fe5](https://github.com/nandohdc/bloodtrail/commit/8c72fe5d5ded6e91c5a5d86d652598e019d31c9b))
* **openspec:** archive correct-local-instruction-verification-premise ([1b69590](https://github.com/nandohdc/bloodtrail/commit/1b69590cd913866830bdd092f6443728d6045346))
* **openspec:** archive correct-local-instruction-verification-premise ([fd2ff14](https://github.com/nandohdc/bloodtrail/commit/fd2ff14467bd5d138bc58446bac4b71258179b34))
* **openspec:** archive correct-required-check-list ([68a4d47](https://github.com/nandohdc/bloodtrail/commit/68a4d47c125a98d1113d1b983da7fb5cbb7323b1))
* **openspec:** archive correct-required-check-list ([a82696b](https://github.com/nandohdc/bloodtrail/commit/a82696bb4742f70d72033ab2df9548acd0e0429c))
* **openspec:** archive cover-bundle-archive-spec-fold ([72a39e5](https://github.com/nandohdc/bloodtrail/commit/72a39e54001079434f3b7ad9f518287d59369ff0))
* **openspec:** archive cover-bundle-archive-spec-fold ([c4d493a](https://github.com/nandohdc/bloodtrail/commit/c4d493a3c370ef384103ec9228a5f72aaf6e6a0e))
* **openspec:** archive cover-local-instruction-control-paths ([bfd7422](https://github.com/nandohdc/bloodtrail/commit/bfd742249edaa14c802f176c97217d9a67802042))
* **openspec:** archive cover-local-instruction-control-paths ([71aa458](https://github.com/nandohdc/bloodtrail/commit/71aa458df1b5b18af5d6689517a42a697f5fced7))
* **openspec:** archive distinguish-empty-governance-range ([76f4f7a](https://github.com/nandohdc/bloodtrail/commit/76f4f7a8e32df13c16e6702258f47a110c98ac8e))
* **openspec:** archive distinguish-empty-governance-range ([42826e9](https://github.com/nandohdc/bloodtrail/commit/42826e93152c1a57732b3803b345a8c04af61679))
* **openspec:** archive enforce-archive-relocation-completeness ([c08c45b](https://github.com/nandohdc/bloodtrail/commit/c08c45bd32473c767393c40b4a13507598fd3e6b))
* **openspec:** archive enforce-archive-relocation-completeness ([bf42852](https://github.com/nandohdc/bloodtrail/commit/bf42852501ff5021b22999216ee7d79f7a9ce104))
* **openspec:** archive establish-design-pattern-governance ([ccc4b14](https://github.com/nandohdc/bloodtrail/commit/ccc4b1495eb21fc42dac30a37c07bed8702c5ba3))
* **openspec:** archive establish-design-pattern-governance ([2bcdbd1](https://github.com/nandohdc/bloodtrail/commit/2bcdbd1bb9232fa84377cadd350829f1dd4be391))
* **openspec:** archive exempt-contract-toolchain-lockfile ([d69758b](https://github.com/nandohdc/bloodtrail/commit/d69758bf567c8ab5ffb3f3151a08cd96fbb38d2c))
* **openspec:** archive exempt-contract-toolchain-lockfile ([070f44e](https://github.com/nandohdc/bloodtrail/commit/070f44e610f0d46aca03ae370ef2063210fa208b))
* **openspec:** archive fix-codecov-test-results-upload ([30ba079](https://github.com/nandohdc/bloodtrail/commit/30ba07986611bff4d7d0d04cfca44e88968a9731))
* **openspec:** archive fix-generated-required-context-reason ([5387439](https://github.com/nandohdc/bloodtrail/commit/53874394f4f6e7e9d762e7c35f12636d7052104c))
* **openspec:** archive fix-generated-required-context-reason ([aea2981](https://github.com/nandohdc/bloodtrail/commit/aea29819a758386f5d04a330617ae42f399cf779))
* **openspec:** archive fix-terminal-named-retry ([def768e](https://github.com/nandohdc/bloodtrail/commit/def768eed0b4f43ccf24772de94ff25baab83a3d))
* **openspec:** archive fix-terminal-named-retry ([c6fa807](https://github.com/nandohdc/bloodtrail/commit/c6fa807b1beaa6346625d8a3af74709af52af4cc))
* **openspec:** archive implement-sdk-core-authority-scope ([8224850](https://github.com/nandohdc/bloodtrail/commit/8224850258514b64ef52ce22f29aa69701ceda51))
* **openspec:** archive implement-sdk-core-authority-scope ([b68d38d](https://github.com/nandohdc/bloodtrail/commit/b68d38ddce225b64c0b540dae1b4b7ff2ea9bc8d))
* **openspec:** archive ratify-contract-version-support-policy ([07aa0f1](https://github.com/nandohdc/bloodtrail/commit/07aa0f177d12de8bb05cd14fe99a43c77e43eda5))
* **openspec:** archive ratify-contract-version-support-policy ([ef6c01b](https://github.com/nandohdc/bloodtrail/commit/ef6c01b66d55db0c45f192982667dbf34f105e3d)), closes [#75](https://github.com/nandohdc/bloodtrail/issues/75)
* **openspec:** archive ratify-repository-topology ([efecee5](https://github.com/nandohdc/bloodtrail/commit/efecee5aeb4f9fc1a295f75f4f4da346691027fe))
* **openspec:** archive ratify-repository-topology ([065081a](https://github.com/nandohdc/bloodtrail/commit/065081a71b596396d88bf8f51dff7b026bb3f727))
* **openspec:** archive ratify-sdk-core-authority-scope ([999ff4e](https://github.com/nandohdc/bloodtrail/commit/999ff4eebad3326af8bab35d83d2ede738e474f4))
* **openspec:** archive ratify-sdk-core-authority-scope ([784cfe1](https://github.com/nandohdc/bloodtrail/commit/784cfe18870a5e635570ee2247704c733e7ee4bd))
* **openspec:** archive record-validator-packaging-policy ([9f9bbca](https://github.com/nandohdc/bloodtrail/commit/9f9bbcad3cef9177fd2942f8af22ec04db9a726d))
* **openspec:** archive record-validator-packaging-policy ([fb612a7](https://github.com/nandohdc/bloodtrail/commit/fb612a7ebe7ae258939000e904951f39bac0da49))
* **openspec:** archive reject-undeclared-platform-coupling ([b8a54e8](https://github.com/nandohdc/bloodtrail/commit/b8a54e8fe8dbdb0902f94f9f7d7d7b2addd9809d))
* **openspec:** archive reject-undeclared-platform-coupling ([98b950e](https://github.com/nandohdc/bloodtrail/commit/98b950ea7345db640bc9bd63ee79054f27781dbc))
* **openspec:** archive reject-undeclared-shipped-imports ([3628461](https://github.com/nandohdc/bloodtrail/commit/362846165d5840497cce614f5696be1fc2eb4917))
* **openspec:** archive reject-undeclared-shipped-imports ([bc1f028](https://github.com/nandohdc/bloodtrail/commit/bc1f028b631e5b8e3054c6bacc17c0a1908d3b0b))
* **openspec:** archive retire-local-instruction-grandfathering ([232376b](https://github.com/nandohdc/bloodtrail/commit/232376b6ebc76ead6797ddc21470998d4f56a6a6))
* **openspec:** archive retire-local-instruction-grandfathering ([a34e6ad](https://github.com/nandohdc/bloodtrail/commit/a34e6ad8746c1bc6bc1f11050f9cd83da4a0e49f))
* **openspec:** archive retire-superseded-scope-regexes ([c5ea9a6](https://github.com/nandohdc/bloodtrail/commit/c5ea9a6747be5c6c3de385c918ec5a14f7374e20))
* **openspec:** archive retire-superseded-scope-regexes ([1c89f38](https://github.com/nandohdc/bloodtrail/commit/1c89f384efc225f0d711ce52dd9b9060d2489fcd))
* **openspec:** archive right-size-change-governance ([4c30dc2](https://github.com/nandohdc/bloodtrail/commit/4c30dc2a680d1da238ad74c763a375ccf1bef5d4))
* **openspec:** archive self-sufficient-archive-movement-fixture ([e176bce](https://github.com/nandohdc/bloodtrail/commit/e176bce9164addbecac863e1491d46e50f6b58bd))
* **openspec:** archive self-sufficient-archive-movement-fixture ([3a581fa](https://github.com/nandohdc/bloodtrail/commit/3a581fa6787c423268af23970f0cdb61e90b8682))
* **openspec:** archive sign-fix-generated-required-context-reason ([280f9c5](https://github.com/nandohdc/bloodtrail/commit/280f9c5650ac5ddfab029ab554982ffdc8052433))
* **openspec:** archive sign-fix-generated-required-context-reason ([52cbdc2](https://github.com/nandohdc/bloodtrail/commit/52cbdc295ca6abf9b1c4419a42584c924fc64060))
* **openspec:** archive specify-delivery-conformance-contract ([#102](https://github.com/nandohdc/bloodtrail/issues/102)) ([ecab83b](https://github.com/nandohdc/bloodtrail/commit/ecab83b3ec7869a94a62b43c3126433518164375))
* **openspec:** archive specify-delivery-conformance-contract ([#102](https://github.com/nandohdc/bloodtrail/issues/102)) ([5409c94](https://github.com/nandohdc/bloodtrail/commit/5409c949e6f604343061a05402352c5b87244627))
* **openspec:** archive verify-packed-artifact-completeness ([39506db](https://github.com/nandohdc/bloodtrail/commit/39506dbfcd697da4b85f96dfab5e6b30fa06b07c))
* **openspec:** archive verify-packed-artifact-completeness ([31128dd](https://github.com/nandohdc/bloodtrail/commit/31128dd32e96395034cfeef51c6af59df93c0e83))
* **openspec:** clarify empty range boundary ([e0cb2a2](https://github.com/nandohdc/bloodtrail/commit/e0cb2a2a3566efe628ac69df34a3625afb608180))
* **openspec:** correct authority-scope fixture evidence ([71e0e88](https://github.com/nandohdc/bloodtrail/commit/71e0e8885b6656580757721c19c321ab33a8a663))
* **openspec:** correct authority-scope fixture evidence ([c8547ca](https://github.com/nandohdc/bloodtrail/commit/c8547ca8ae420fc58f1d335789ce41b6ebcf22d2))
* **openspec:** cover local-instruction control paths ([716e35b](https://github.com/nandohdc/bloodtrail/commit/716e35b4f10d07ecc9c33c3e4fdb94fb395f1255))
* **openspec:** fold contract-reuse-assessment into the canonical capability spec ([48d7c91](https://github.com/nandohdc/bloodtrail/commit/48d7c91c237908f5b826895c96330e7f33a00ad0))
* **openspec:** fold contract-reuse-assessment into the canonical capability spec ([60411db](https://github.com/nandohdc/bloodtrail/commit/60411db6d11db1dab0794f8fb310b8e291841245))
* **openspec:** fold delivery-conformance-contract delta into canonical spec ([#102](https://github.com/nandohdc/bloodtrail/issues/102)) ([76833a2](https://github.com/nandohdc/bloodtrail/commit/76833a20c2a675afcaadb2b0629e93a5c25e22a5))
* **openspec:** fold delivery-conformance-contract delta into canonical spec ([#102](https://github.com/nandohdc/bloodtrail/issues/102)) ([bc9cf99](https://github.com/nandohdc/bloodtrail/commit/bc9cf9959ce27457c230556b1a8158a37aa58402))
* **openspec:** fold exact-one contract support and sign the ratification ([14ccbc6](https://github.com/nandohdc/bloodtrail/commit/14ccbc6889f37922b21e62cfc764186b2c5e8388))
* **openspec:** fold exact-one contract support into the canonical SDK spec ([83a1902](https://github.com/nandohdc/bloodtrail/commit/83a19020d4d1e255c573acc32f083c36c86dcf94))
* **openspec:** fold implement-sdk-core-authority-scope into security-audit-sdk-core ([246ce44](https://github.com/nandohdc/bloodtrail/commit/246ce44a5b523942c12737073feffae260fe34a8))
* **openspec:** fold implement-sdk-core-authority-scope into security-audit-sdk-core ([7cd48e8](https://github.com/nandohdc/bloodtrail/commit/7cd48e80e614e3b07bc3094757d1e23457eb3c42))
* **openspec:** fold packed artifact completeness into the canonical SDK spec ([534ae9d](https://github.com/nandohdc/bloodtrail/commit/534ae9d8b6843706da86bfe9107e7ef65ebef605))
* **openspec:** fold packed artifact completeness into the canonical SDK spec ([6d3e39b](https://github.com/nandohdc/bloodtrail/commit/6d3e39b53dd81ac43c4bb1336fff2808e1e58aa0))
* **openspec:** fold path classification completeness into the canonical spec ([1948f9f](https://github.com/nandohdc/bloodtrail/commit/1948f9f5d4a86471e7b8fba6cfb80268802cde9c))
* **openspec:** fold path classification completeness into the canonical spec ([fadb4e9](https://github.com/nandohdc/bloodtrail/commit/fadb4e940fe976ba17e610c12e504854811c51bd)), closes [#202](https://github.com/nandohdc/bloodtrail/issues/202)
* **openspec:** fold platform coupling verification into the canonical SDK spec ([45c6227](https://github.com/nandohdc/bloodtrail/commit/45c6227647007fa32e6974dd34d7800a05b1c80b))
* **openspec:** fold platform coupling verification into the canonical SDK spec ([3bf0332](https://github.com/nandohdc/bloodtrail/commit/3bf03320473099cdf90cbe080722ee41f6e83c42))
* **openspec:** fold R25 into the canonical governance spec ([61b0bb7](https://github.com/nandohdc/bloodtrail/commit/61b0bb78cf784b0c21b4d62a177fd22930355f0a))
* **openspec:** fold R25 into the canonical governance spec ([2de6e07](https://github.com/nandohdc/bloodtrail/commit/2de6e073308b7291ad8be628e45c534b087438ee))
* **openspec:** fold repository-topology into the canonical capability spec ([5a66806](https://github.com/nandohdc/bloodtrail/commit/5a66806e70004fd46e7a71126f61add9f73019ae))
* **openspec:** fold repository-topology into the canonical capability spec ([3cbaf18](https://github.com/nandohdc/bloodtrail/commit/3cbaf1821613e4ce6b2ebc3d446e41bc09ded1a7))
* **openspec:** fold sdk-core authority-scope into the canonical capability spec ([514d700](https://github.com/nandohdc/bloodtrail/commit/514d7008a44baeffc6c04e94e773071a10d20d7c))
* **openspec:** fold sdk-core authority-scope into the canonical capability spec ([1d9866d](https://github.com/nandohdc/bloodtrail/commit/1d9866d91b83d64bc08904e6934a1afa658d9c54))
* **openspec:** fold shipped-import verification into canonical SDK spec ([3284aba](https://github.com/nandohdc/bloodtrail/commit/3284aba5ddc3eddf616a278c85ab87c911a09dd6))
* **openspec:** fold shipped-import verification into canonical SDK spec ([69e0cd8](https://github.com/nandohdc/bloodtrail/commit/69e0cd84a9043d75ce03379d2ae765e4e14b5e1f))
* **openspec:** fold the contract toolchain exemption into the canonical SDK spec ([f7e3f70](https://github.com/nandohdc/bloodtrail/commit/f7e3f70ca71aeb8c5ed0417c277707fa4f4db3a5))
* **openspec:** fold the contract toolchain exemption into the canonical SDK spec ([c30b090](https://github.com/nandohdc/bloodtrail/commit/c30b090971b35da1824f421b787f17bae9d34786))
* **openspec:** fold the empty-range perimeter requirement into the canonical spec ([9e1aea3](https://github.com/nandohdc/bloodtrail/commit/9e1aea334e90f7f03feaacdb0c7f38cbf207bfdc))
* **openspec:** fold the empty-range perimeter requirement into the canonical spec ([8150ff0](https://github.com/nandohdc/bloodtrail/commit/8150ff0fe2f9a65964ed47fb8c277d9b43bb52a5))
* **openspec:** mark CRA lifecycle closure complete in archived tasks ([bc3571d](https://github.com/nandohdc/bloodtrail/commit/bc3571d2f8eb9b2a412811bc1a47330a1aa72c34))
* **openspec:** mark CRA lifecycle closure complete in archived tasks ([5f0f23d](https://github.com/nandohdc/bloodtrail/commit/5f0f23d0c52a365617f92c7c5459e51cd983d462))
* **openspec:** mark evidenced decision-record tasks complete ([3aedfec](https://github.com/nandohdc/bloodtrail/commit/3aedfec158b47beb56f0a5e38c7801e7bc3a323a))
* **openspec:** materialize ADR 0009 ratifying the standalone repository topology ([ba004a2](https://github.com/nandohdc/bloodtrail/commit/ba004a2766a1a7cff81d1b16b6ce03d5f3b6126f))
* **openspec:** materialize ADR 0009 ratifying the standalone repository topology ([1f6ed5f](https://github.com/nandohdc/bloodtrail/commit/1f6ed5f700caada6814f99986a30a62e79fd5881))
* **openspec:** materialize authority-scope decision records ([605f22e](https://github.com/nandohdc/bloodtrail/commit/605f22edb88c1bb6e124e83d32466aeddc3a3358))
* **openspec:** materialize authority-scope decision records ([3463e60](https://github.com/nandohdc/bloodtrail/commit/3463e60bc8af90d848ccf43d265da3c82bdadd1a))
* **openspec:** materialize design-pattern governance capability and reconcile lifecycle tasks ([d0b760b](https://github.com/nandohdc/bloodtrail/commit/d0b760b77e9f61cdc84bda60cd202dbcc38ca12a))
* **openspec:** plan Codecov test-results upload fix ([ce6e85c](https://github.com/nandohdc/bloodtrail/commit/ce6e85c1b2862200b7aeb1633f3170ba422e878b))
* **openspec:** propose agent skills pointer alignment ([b5ea719](https://github.com/nandohdc/bloodtrail/commit/b5ea7190107bfe8217b4dd56f6222fb0edd78812))
* **openspec:** propose bundling validator runtime helpers for production-only installs ([60492fe](https://github.com/nandohdc/bloodtrail/commit/60492fe5fb12aa76eb77f1bbe9e853e03e3d67d4))
* **openspec:** propose contract reuse assessment ([d9ff9aa](https://github.com/nandohdc/bloodtrail/commit/d9ff9aaa6f6cd7185dbe62767ae8457e14d515e4))
* **openspec:** propose contract reuse assessment ([771385f](https://github.com/nandohdc/bloodtrail/commit/771385f8bd64fdff1eb39a7311982dbb1a2ff355))
* **openspec:** propose contract version support policy ratification ([a984ff6](https://github.com/nandohdc/bloodtrail/commit/a984ff6b541e700ca54cae5b920babd8f764dc75))
* **openspec:** propose correcting the required CI check list ([1091fd0](https://github.com/nandohdc/bloodtrail/commit/1091fd0ab859553becb43de83bdcd8021ec92e57))
* **openspec:** propose empty governance range distinction ([bb68fdd](https://github.com/nandohdc/bloodtrail/commit/bb68fdde60585122963583ae454395a3e63cb8a6))
* **openspec:** propose enforcing archive relocation completeness ([fd6320c](https://github.com/nandohdc/bloodtrail/commit/fd6320cb0c6b92c28e3d359a314acb337c5cb319))
* **openspec:** propose exempt-contract-toolchain-lockfile ([ff7b71a](https://github.com/nandohdc/bloodtrail/commit/ff7b71a535d1d5b6a81c2c2b45700aa0657d248b))
* **openspec:** propose generated required-context reason fix ([34a7be2](https://github.com/nandohdc/bloodtrail/commit/34a7be2f9617c5ca3090905d4f2179c888992b1a))
* **openspec:** propose issue-78 sdk-core authority-scope formalization ([bfb7f76](https://github.com/nandohdc/bloodtrail/commit/bfb7f76ec400fe40bb1dbdfa29d6689bcab3e885))
* **openspec:** propose issue-78 sdk-core authority-scope formalization ([04c0595](https://github.com/nandohdc/bloodtrail/commit/04c059569fc63a6910db824c975ef15afb0bea64))
* **openspec:** propose issue-79 duplicate-core diagnostic ([29ab7e7](https://github.com/nandohdc/bloodtrail/commit/29ab7e7f0f75da8cf945055069092dcc58065e4b))
* **openspec:** propose issue-79 duplicate-core diagnostic ([d27a0e0](https://github.com/nandohdc/bloodtrail/commit/d27a0e064cbd0ff4aba4955c6c193a8f29f7402f))
* **openspec:** propose packed artifact completeness verification ([3e3d885](https://github.com/nandohdc/bloodtrail/commit/3e3d885926c490394be340ab52a4d6b96d463dae))
* **openspec:** propose rejecting undeclared shipped imports ([088f37f](https://github.com/nandohdc/bloodtrail/commit/088f37f54f3517dd35eed6ac9969a333abcdbf55))
* **openspec:** propose repository topology ratification ([f5c69f7](https://github.com/nandohdc/bloodtrail/commit/f5c69f7cc08954715106b5339473ef9e421f97bf))
* **openspec:** propose repository topology ratification ([921125c](https://github.com/nandohdc/bloodtrail/commit/921125c99be4afe6334376a02df28c7fc8131218))
* **openspec:** propose retiring the local-instruction grandfathering entry ([029f8fb](https://github.com/nandohdc/bloodtrail/commit/029f8fb613e81c6282b1643194c8df15acebfeb9))
* **openspec:** propose retiring the local-instruction grandfathering entry ([68fb968](https://github.com/nandohdc/bloodtrail/commit/68fb9680c578aed2b8abf6d90e28e22d3455c0e2))
* **openspec:** propose scope-regex retirement ([db761ed](https://github.com/nandohdc/bloodtrail/commit/db761ed7f43a384879e91c64424cc97160f914e3))
* **openspec:** propose self-sufficient archive movement fixture ([5a84789](https://github.com/nandohdc/bloodtrail/commit/5a84789f63c0a45626001960df3264ff6ac47d52))
* **openspec:** propose signing the archived required-context record ([6d809c8](https://github.com/nandohdc/bloodtrail/commit/6d809c89665001adfd8423bab1f4b7191f159583))
* **openspec:** propose spec-fold coverage keeper for the bundle archive ([c654b99](https://github.com/nandohdc/bloodtrail/commit/c654b99242f2ea050ba4a6a266d108f9eaa268fe))
* **openspec:** propose terminal named retry fix ([df49da8](https://github.com/nandohdc/bloodtrail/commit/df49da8c4d7190babac6dbf0d05dde277117c63b))
* **openspec:** propose undeclared platform coupling rejection ([c7e543f](https://github.com/nandohdc/bloodtrail/commit/c7e543f193672be8c551546a206f757fd671e2f6))
* **openspec:** propose validator packaging policy decision record ([bf96500](https://github.com/nandohdc/bloodtrail/commit/bf96500cf2274a8d8d068da84156ae0d9532b9ef))
* **openspec:** ratify sdk-core authority scope ([#77](https://github.com/nandohdc/bloodtrail/issues/77)) ([2203521](https://github.com/nandohdc/bloodtrail/commit/220352168a072914c61a15db8dca1762666dba43))
* **openspec:** ratify sdk-core authority scope ([#77](https://github.com/nandohdc/bloodtrail/issues/77)) ([b0e92f5](https://github.com/nandohdc/bloodtrail/commit/b0e92f5ba402466e2b07b356b99db7e3e1153341))
* **openspec:** reconcile correct-required-check-list task state ([86d9e80](https://github.com/nandohdc/bloodtrail/commit/86d9e80ee77848dc478cdffd281c0c5c88b19039))
* **openspec:** reconcile design-pattern governance with right-sized governance ([e536c9b](https://github.com/nandohdc/bloodtrail/commit/e536c9b74ec009a1bfad1c1561d478cb48600ba4))
* **openspec:** reconcile fix-generated-required-context-reason task state ([968978e](https://github.com/nandohdc/bloodtrail/commit/968978e9f8089ebd72341aa588bb495c11e5e032))
* **openspec:** reconcile ratify-repository-topology task state for ADR 0009 materialization ([bf507d2](https://github.com/nandohdc/bloodtrail/commit/bf507d242dbba03db19cc04b8483caae98b3ddd5))
* **openspec:** reconcile sign-fix-generated-required-context-reason task state ([05abdda](https://github.com/nandohdc/bloodtrail/commit/05abddad4452fb6798f00c084d06d69dcea54d89))
* **openspec:** record Codecov fix delivery ([6bfc5c6](https://github.com/nandohdc/bloodtrail/commit/6bfc5c6d83039a442f23226cd882ac29d46af233))
* **openspec:** record Codecov live verification ([87c8e7e](https://github.com/nandohdc/bloodtrail/commit/87c8e7e7b333869039588226a18276f748d8dc71))
* **openspec:** record post-commit verification evidence for task 3.6 ([5dbe523](https://github.com/nandohdc/bloodtrail/commit/5dbe523b434a8422339348c98b3e2ee1f81c3036))
* **openspec:** record the contract reuse assessment for the toolchain exemption ([f17734f](https://github.com/nandohdc/bloodtrail/commit/f17734f8e122eddbd0a9f522cbfb3acb287e0dd1))
* **openspec:** record the release PR governance result for task 4.2 ([bad7d81](https://github.com/nandohdc/bloodtrail/commit/bad7d81fd4782800eb21e431f7c29e395ab67fdf))
* **openspec:** refine contract reuse assessment ([6b04d56](https://github.com/nandohdc/bloodtrail/commit/6b04d56fe417fe864d5cd098c39f306b66d517b8))
* **openspec:** refine contract reuse assessment ([81d0fe1](https://github.com/nandohdc/bloodtrail/commit/81d0fe1fea80342b4b63e94f9d16547cc7c97c10))
* **openspec:** refine terminal retry admission scope ([269bbb7](https://github.com/nandohdc/bloodtrail/commit/269bbb7644b1f8d1f8c7c2c0d51c6316b60a5e98))
* **openspec:** restore proposal artifact final newlines ([a0b1c1c](https://github.com/nandohdc/bloodtrail/commit/a0b1c1c7682f4729f210c9356661cfc7ad5af597))
* **openspec:** specify the delivery conformance contract ([#102](https://github.com/nandohdc/bloodtrail/issues/102)) ([b45abf2](https://github.com/nandohdc/bloodtrail/commit/b45abf236ef95a2ff816a08cd61af418dedb5a6f))
* **openspec:** specify the delivery conformance contract ([#102](https://github.com/nandohdc/bloodtrail/issues/102)) ([464fa2e](https://github.com/nandohdc/bloodtrail/commit/464fa2e9c300b56f12c89e1a7f32dbf961329ba4))
* **plans:** add a triage and implementation plan for every open issue ([9ce97de](https://github.com/nandohdc/bloodtrail/commit/9ce97de436590a830e8972a756b14a0c9be4fac5))
* **plans:** add a triage and implementation plan for every open issue ([9235578](https://github.com/nandohdc/bloodtrail/commit/9235578e9d50693000b18e2515fce44c1f2aa04f))
* **plans:** record the self-sufficient archive movement fixture plan ([e3e4fab](https://github.com/nandohdc/bloodtrail/commit/e3e4fab4c1b198797f2ee1dfef3238ee8f76f023))
* **plans:** refresh open issue plans ([e49931c](https://github.com/nandohdc/bloodtrail/commit/e49931cececf21770b0819799aa379d07ac179cd))
* **plans:** refresh open issue plans ([2576cc2](https://github.com/nandohdc/bloodtrail/commit/2576cc20496e39e9b64e97e5287937ada85494a1))
* record issue 69 lifecycle decisions ([cc41eff](https://github.com/nandohdc/bloodtrail/commit/cc41eff686d52c645e5d88203bdc75b4badd288f))
* **sdk:** ratify exact-one contract support policy ([22647ae](https://github.com/nandohdc/bloodtrail/commit/22647aefef17e889bcf106fa1f9b0a58bd154f7a))
* **sdk:** ratify exact-one contract support policy ([afa0acc](https://github.com/nandohdc/bloodtrail/commit/afa0acc976469b3cb869eb543f66c44111d860e0))
* **sdk:** record ADR-SDK-011 validator runtime packaging policy ([3003e73](https://github.com/nandohdc/bloodtrail/commit/3003e73663daf0c8392063488b4b59826e9daf9c))
* **sdk:** record ADR-SDK-011 validator runtime packaging policy ([401f3ad](https://github.com/nandohdc/bloodtrail/commit/401f3ad812a000126c0458cf520c00ba4259c2d7))
* **sdk:** store the signed governance record for the contract-version policy ([fca8865](https://github.com/nandohdc/bloodtrail/commit/fca88653d96ae5952990363307422cda64bbc96e))
* **sdk:** store the signed record for the contract reuse assessment ([1c55a9c](https://github.com/nandohdc/bloodtrail/commit/1c55a9c408ca4e2bf48c4d5a06a629201b7bf918))
* **sdk:** store the signed record for the contract reuse assessment ([591fcf9](https://github.com/nandohdc/bloodtrail/commit/591fcf9d2b8915613b3cfc9b389a63c1a46b3bb8))
* **sdk:** store the signed record for the required-context fix ([71c65a0](https://github.com/nandohdc/bloodtrail/commit/71c65a0c8f1af918d87a035541f148f17dcafff5))
* **sdk:** store the signed record for the required-context fix ([7df47dd](https://github.com/nandohdc/bloodtrail/commit/7df47dd958b7ee6695804efb67d1c1a30a0aa131))
* **sdk:** supersede the signed record for the contract reuse assessment canonical fold ([9cbee47](https://github.com/nandohdc/bloodtrail/commit/9cbee47030bb6dd84e002217d6f1f706097521b9))

## [0.3.0](https://github.com/nandohdc/bloodtrail/compare/v0.2.9...v0.3.0) (2026-08-13)


### Added

* **governance:** enforce proportionate change governance ([#151](https://github.com/nandohdc/bloodtrail/issues/151)) ([ff0154d](https://github.com/nandohdc/bloodtrail/commit/ff0154dac4527f4bb6abbc59a0dc9701a630f6a0))


### Fixed

* **governance:** enforce publication paths, content binding, and archive anchors ([#153](https://github.com/nandohdc/bloodtrail/issues/153)) ([f7239d7](https://github.com/nandohdc/bloodtrail/commit/f7239d7d0cb910ab0d6d74ab8233f7d81aeabd31))
* **governance:** re-bind the signed record to the merged content ([#154](https://github.com/nandohdc/bloodtrail/issues/154)) ([4a551f7](https://github.com/nandohdc/bloodtrail/commit/4a551f796e0dc06bf3b310966645f00ab02c5dbe))

## [0.2.9](https://github.com/nandohdc/bloodtrail/compare/v0.2.8...v0.2.9) (2026-08-11)


### Fixed

* **sdk:** attest archive movement so verification survives squash merges ([#148](https://github.com/nandohdc/bloodtrail/issues/148)) ([a73da8b](https://github.com/nandohdc/bloodtrail/commit/a73da8ba1d78519e090fe3a78dfd4273b8ddf2e7))


### Documentation

* **openspec:** archive the archive-movement attestation change ([#149](https://github.com/nandohdc/bloodtrail/issues/149)) ([12b731d](https://github.com/nandohdc/bloodtrail/commit/12b731d3689e8c3c8b2bd58f924f1da951ff518c))
* **openspec:** complete and archive the SDK adversarial-review remediation ([#20](https://github.com/nandohdc/bloodtrail/issues/20)) ([#146](https://github.com/nandohdc/bloodtrail/issues/146)) ([706dd93](https://github.com/nandohdc/bloodtrail/commit/706dd935caf6a58a2d223a3ec421303f989e9e88))

## [0.2.8](https://github.com/nandohdc/bloodtrail/compare/v0.2.7...v0.2.8) (2026-08-11)


### Documentation

* **openspec:** archive CodeScene integration ([#143](https://github.com/nandohdc/bloodtrail/issues/143)) ([3464fab](https://github.com/nandohdc/bloodtrail/commit/3464fabfc02d6df4147d997203c56f44ee53d2ff))

## [0.2.7](https://github.com/nandohdc/bloodtrail/compare/v0.2.6...v0.2.7) (2026-08-11)


### Documentation

* **openspec:** resolve CodeScene observation 4.5 — a parser blind spot, not a scoping rule ([#139](https://github.com/nandohdc/bloodtrail/issues/139)) ([37f9680](https://github.com/nandohdc/bloodtrail/commit/37f9680bc33240b36f1e7af45606b9d004c1c98e))

## [0.2.6](https://github.com/nandohdc/bloodtrail/compare/v0.2.5...v0.2.6) (2026-08-10)


### Documentation

* **openspec:** archive Codecov components change ([#137](https://github.com/nandohdc/bloodtrail/issues/137)) ([3a10f0d](https://github.com/nandohdc/bloodtrail/commit/3a10f0d0316496f307152778d056746583f10a77))

## [0.2.5](https://github.com/nandohdc/bloodtrail/compare/v0.2.4...v0.2.5) (2026-08-10)


### Documentation

* **openspec:** propose correcting the local-instruction verification premise ([#135](https://github.com/nandohdc/bloodtrail/issues/135)) ([9e356f3](https://github.com/nandohdc/bloodtrail/commit/9e356f3a81b1290d61b7fc69fd0e1b38d367a285))

## [0.2.4](https://github.com/nandohdc/bloodtrail/compare/v0.2.3...v0.2.4) (2026-08-10)


### Documentation

* **openspec:** extend the remediation review packet with candidate defects ([#58](https://github.com/nandohdc/bloodtrail/issues/58)) ([#133](https://github.com/nandohdc/bloodtrail/issues/133)) ([5f3da30](https://github.com/nandohdc/bloodtrail/commit/5f3da30186766ef5680b75ec933bf1f315a25d19))

## [0.2.3](https://github.com/nandohdc/bloodtrail/compare/v0.2.2...v0.2.3) (2026-08-10)


### Documentation

* **openspec:** reconcile remediation findings and refresh the review packet ([#56](https://github.com/nandohdc/bloodtrail/issues/56)) ([71dbd95](https://github.com/nandohdc/bloodtrail/commit/71dbd9535201501605e000afe14069a2a0be46ec))

## [0.2.2](https://github.com/nandohdc/bloodtrail/compare/v0.2.1...v0.2.2) (2026-08-08)


### Documentation

* **readme:** add SonarQube quality gate, reliability, and maintainability badges ([#54](https://github.com/nandohdc/bloodtrail/issues/54)) ([96ce805](https://github.com/nandohdc/bloodtrail/commit/96ce80578878beff19a6103494aaac1ab71930f8))

## [0.2.1](https://github.com/nandohdc/bloodtrail/compare/v0.2.0...v0.2.1) (2026-08-08)


### Fixed

* **ci:** make the codescene delta gate actually fail on findings ([#52](https://github.com/nandohdc/bloodtrail/issues/52)) ([1f89b4c](https://github.com/nandohdc/bloodtrail/commit/1f89b4c61fbf31dfb9fe970645c8bb99f1ac6308))

## [0.2.0](https://github.com/nandohdc/bloodtrail/compare/v0.1.0...v0.2.0) (2026-08-08)


### Added

* **ci:** add CodeScene delta analysis gate and per-workspace quality profiles ([#49](https://github.com/nandohdc/bloodtrail/issues/49)) ([afadcd9](https://github.com/nandohdc/bloodtrail/commit/afadcd963dde4380eaf0629c3bc8d6e9a44a08fa))

## 0.1.0 (2026-08-07)


### Added

* add openspec skills for proposing, syncing, updating, and verifying changes ([a7dfa8b](https://github.com/nandohdc/bloodtrail/commit/a7dfa8b4a1207ca58e2818b6ff303b371c6afa61))
* **release:** add Release Please setup and amend the exact-commit review gate ([52987bd](https://github.com/nandohdc/bloodtrail/commit/52987bd24035367e2e4694a40068fae15ddff297))
* **release:** add Release Please, changelog, and release runbook ([b155a1e](https://github.com/nandohdc/bloodtrail/commit/b155a1e1c1170e729cd8a95a60ec1ef8a3d93dbf)), closes [#20](https://github.com/nandohdc/bloodtrail/issues/20)


### Fixed

* **release:** bootstrap the changelog and pin the initial version ([c4786de](https://github.com/nandohdc/bloodtrail/commit/c4786de17b9fb82ee371fc7bc625774791d9f31b))
* **release:** bootstrap the changelog and pin the initial version ([ad98ebc](https://github.com/nandohdc/bloodtrail/commit/ad98ebcca7091ed17d8d58b0dd95aab094fbe136)), closes [#20](https://github.com/nandohdc/bloodtrail/issues/20)


### Documentation

* **openspec:** make the exact-commit review gate satisfiable ([4ed0830](https://github.com/nandohdc/bloodtrail/commit/4ed083002c0d28f5f4b3769394e8890308b949c0)), closes [#20](https://github.com/nandohdc/bloodtrail/issues/20)
* **sdk:** document F-08 bounded identity-retention migration ([23ecf6d](https://github.com/nandohdc/bloodtrail/commit/23ecf6d4b463c2fa3845e1c257296691e3c6e3dd))
* **sdk:** document F-08 bounded identity-retention migration ([689fc39](https://github.com/nandohdc/bloodtrail/commit/689fc394e36642b814df6672b3b514ba95c27944)), closes [#28](https://github.com/nandohdc/bloodtrail/issues/28)

## Changelog

All notable changes to Bloodtrail are documented in this file. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this repository adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html). During the `0.x` series, breaking
changes ride a **minor** bump and appear under a `Breaking` sub-heading.

This file is maintained by Release Please from Conventional Commit subjects. Edit it by hand only
in the manual-fallback case described in [`RELEASING.md`](RELEASING.md).

A `vX.Y.Z` tag here versions the **repository as a milestone**. It is not a package release: every
workspace stays private and unpublished, and the SDK package version is governed separately. See
[`RELEASING.md`](RELEASING.md).

Release Please inserts each released version directly below this preamble, newest first. There is
no `Unreleased` section: unreleased work lives in the Conventional Commit history until a Release PR
collects it.

The changelog starts at `f368cb49416b2fc9bc25311871e42a7c01469a99`, the point at which release
management was introduced (`bootstrap-sha`). Earlier history is in Git and in the OpenSpec archives.
