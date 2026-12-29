# Slab Wall

A graded card collection on lit glass walls. It runs in the browser, with no server.

- Your cards and what you paid stay in your browser. They are never part of this repository.
- `sales/sales.json` holds past eBay sales for the cards in `sales/cards.json`. The **Find sales** action looks them up with [CompSniper](https://compsniper.com), using a key kept in the repository secret `COMPSNIPER_KEY`.
- `pop/pop.json` holds PSA's population counts. The **Daily pop** action asks PSA's own API for every card he owns once a day, using the secret `PSA_TOKEN`, and adds a dated reading when a count changes. Until that is set up, the **Find pop** action reads whole sets about once a month with CompSniper.
- `counts/counts.json` holds how many times each card sold in 12 months, 2 years and 5 years, and `counts/sales.json` the sales themselves, from PSA's records by way of [SellerComps](https://sellercomps.com), using the repository secret `SELLERCOMP_KEY`. The **Count sales** action fills it in, a few cards at a time as searches allow.
- `live/live.json` holds how many copies of each card are listed on eBay and the lowest Buy It Now price. The **Find lowest prices** action refreshes it every three hours once the repository has the secrets `EBAY_APP_ID` and `EBAY_CERT_ID`.
- `pictures/pictures.json` holds PriceCharting's picture addresses by card id. The **Find pictures** action fills in any id from `pictures/ids.txt` and any card from `pictures/cards.txt` that is missing.
- The card lists come from [Yugipedia](https://yugipedia.com) (CC BY-SA 4.0) by way of YAML Yugi, and [TCGdex](https://tcgdex.dev) (MIT).
