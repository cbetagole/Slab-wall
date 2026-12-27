# Slab Wall

A graded card collection on lit glass walls. It runs in the browser, with no server.

- Your cards and what you paid stay in your browser. They are never part of this repository.
- `sales/sales.json` holds past eBay sales for the cards in `sales/cards.json`. The **Find sales** action looks them up with [CompSniper](https://compsniper.com), using a key kept in the repository secret `COMPSNIPER_KEY`.
- `pictures/pictures.json` holds PriceCharting's picture addresses by card id. The **Find pictures** action fills in any id from `pictures/ids.txt` and any card from `pictures/cards.txt` that is missing.
- The card lists come from [Yugipedia](https://yugipedia.com) (CC BY-SA 4.0) by way of YAML Yugi, and [TCGdex](https://tcgdex.dev) (MIT).
