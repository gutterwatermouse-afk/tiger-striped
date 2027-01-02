  // files/js/views/tiger-store.js
  /* Tiger Striped Store — Tiger Striped gear bought with available XP or dollars
     and mailed to the buyer's house. The catalogue lives in state.tigerStore:
     items (costs, sizes, photos, stock, active flag), orders (delivery address,
     payment, mailing status and receipts) and one cart per signed-in account.
     Only the administrator edits costs, adds items, photos, stock counts, takes
     items off the store and emails receipts. */
  var TS_STORE_CATEGORIES = ["Watches", "Jewelry", "Clothing", "Footwear", "Headwear", "Safety", "Tools", "Mugs", "Devices", "Accessories", "Stationery", "Gift Cards", "Other"];
  var tsUsSizes = (start, end) => {
    const out = [];
    for (let n = start; n <= end; n += 0.5) out.push(`US ${Number.isInteger(n) ? n : n.toFixed(1)}`);
    return out;
  };
  var tsMensTops = ["S (34\u201336 in chest)", "M (38\u201340 in chest)", "L (42\u201344 in chest)", "XL (46\u201348 in chest)", "XXL (50\u201352 in chest)", "3XL (54\u201356 in chest)", "4XL (58\u201360 in chest)", "5XL (62\u201364 in chest)"];
  var tsWomensTops = ["XS (0\u20132)", "S (4\u20136)", "M (8\u201310)", "L (12\u201314)", "XL (16\u201318)", "XXL (20\u201322)", "3XL (24\u201326)"];
  var tsMensPants = ["S (28\u201330 waist)", "M (32\u201334 waist)", "L (36\u201338 waist)", "XL (40\u201342 waist)", "XXL (44\u201346 waist)", "3XL (48\u201350 waist)", "4XL (52\u201354 waist)", "5XL (56\u201358 waist)"];
  var tsWomensPants = ["XS (0\u20132)", "S (4\u20136)", "M (8\u201310)", "L (12\u201314)", "XL (16\u201318)", "XXL (20\u201322)", "3XL (24\u201326)"];
  var tsHatSizes = ["XS/S (20\u201321 in)", "S/M (21\u201322 in)", "M/L (22\u201323 in)", "L/XL (23\u201324 in)", "XL/XXL (24\u201325 in)", "XXL/3XL (25\u201326 in)"];
  var tsMensShoeSizes = tsUsSizes(6, 15);
  var tsWomensShoeSizes = tsUsSizes(5, 12);
  var tsShoelaceSizes = ["27 in (69 cm)", "36 in (91 cm)", "45 in (114 cm)", "54 in (137 cm)", "63 in (160 cm)", "72 in (183 cm)"];
  var tsBraceletSizes = ["Small (7 in)", "Medium (8 in)", "Large (9 in)"];
  var tsBandaSizes = ["One size (22 \xD7 22 in)"];
  var tsCardsSizes = ["Standard (3.5 \xD7 2 in)"];
  var tsGloveSizes = ["S", "M", "L", "XL", "XXL"];
  var tsVestMensSizes = ["S", "M", "L", "XL", "XXL", "3XL"];
  var tsVestWomensSizes = ["XS", "S", "M", "L", "XL", "XXL", "3XL"];
  var tsMensChainSizes = ["20 in", "22 in", "24 in"];
  var tsWomensChainSizes = ["16 in", "18 in", "20 in"];
  var tsMensRingSizes = ["7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "13", "14"];
  var tsWomensRingSizes = ["4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10"];
  var tsSeedAdded = (daysAgo) => new Date(Date.now() - daysAgo * 864e5).toISOString();
  var tsWatchSizes = ["38 mm", "40 mm", "42 mm"];
  var tigerStoreSeedItems = () => [
    { id: "ts-watch-steel-rose", name: "Tiger Striped Steel & Rose Gold Watch", category: "Watches", description: "Automatic sports watch with brushed steel outer links, rose-gold-tone inner links, a fluted bezel and a black dial with orange and copper tiger stripes. Sapphire crystal, luminous hands, date window and 100 m water resistance.", price: 1290, xp: 258000, photo: "./photos/store-watch-steel-rose.jpg", specs: ["Case: 40 mm steel", "Bracelet: brushed steel and rose-gold-tone links", "Bezel: fluted", "Dial: black with orange and copper tiger stripes", "Crystal: sapphire", "Water resistance: 100 m", "Movement: automatic", "Sizes: 38 mm, 40 mm, 42 mm"], sizeGroups: { Male: tsWatchSizes, Female: tsWatchSizes }, stock: 6, active: true, addedAt: tsSeedAdded(0) },
    { id: "ts-watch-rose-gold", name: "Tiger Striped Rose Gold Automatic Watch", category: "Watches", description: "Automatic watch in polished rose-gold-tone steel with a matching link bracelet, fluted bezel and a black dial with orange and copper tiger stripes. Sapphire crystal, luminous hands, date window and 100 m water resistance.", price: 1690, xp: 338000, photo: "./photos/store-watch-rose-gold.jpg", specs: ["Case: 40 mm rose-gold-tone steel", "Bracelet: rose-gold-tone link bracelet", "Bezel: fluted", "Dial: black with orange and copper tiger stripes", "Crystal: sapphire", "Water resistance: 100 m", "Movement: automatic", "Sizes: 38 mm, 40 mm, 42 mm"], sizeGroups: { Male: tsWatchSizes, Female: tsWatchSizes }, stock: 6, active: true, addedAt: tsSeedAdded(0) },
    { id: "ts-watch-two-tone", name: "Tiger Striped Two-Tone Fluted Watch", category: "Watches", description: "Two-tone automatic watch with brushed steel links and rose-gold-tone center links, a fluted bezel and a black tiger-stripe dial with silver and rose-gold hands. Sapphire crystal, luminous markers, date window and 100 m water resistance.", price: 1190, xp: 238000, photo: "./photos/store-watch-two-tone.jpg", specs: ["Case: 40 mm two-tone steel", "Bracelet: steel and rose-gold-tone links", "Bezel: fluted", "Dial: black with silver and rose-gold hands", "Crystal: sapphire", "Water resistance: 100 m", "Movement: automatic", "Sizes: 38 mm, 40 mm, 42 mm"], sizeGroups: { Male: tsWatchSizes, Female: tsWatchSizes }, stock: 6, active: true, addedAt: tsSeedAdded(0) },
    { id: "ts-watch-rose-multi", name: "Tiger Striped Rose Gold Tiger-Dial Watch", category: "Watches", description: "Rose-gold-tone automatic watch with a fluted bezel and a black dial layered with tiger stripes in gold, silver, copper and orange. Sapphire crystal, luminous markers and 100 m water resistance.", price: 1790, xp: 358000, photo: "./photos/store-watch-rose-multi.jpg", specs: ["Case: 40 mm rose-gold-tone steel", "Bracelet: rose-gold-tone links", "Bezel: fluted", "Dial: black with gold, silver, copper and orange tiger stripes", "Crystal: sapphire", "Water resistance: 100 m", "Movement: automatic", "Sizes: 38 mm, 40 mm, 42 mm"], sizeGroups: { Male: tsWatchSizes, Female: tsWatchSizes }, stock: 5, active: true, addedAt: tsSeedAdded(0) },
    { id: "ts-watch-yellow-gold", name: "Tiger Striped Yellow Gold Tiger-Dial Watch", category: "Watches", description: "Yellow-gold-tone automatic watch with a matching link bracelet, fluted bezel and a black dial layered with tiger stripes in gold, silver, copper and orange. Sapphire crystal, luminous markers and 100 m water resistance.", price: 1890, xp: 378000, photo: "./photos/store-watch-yellow-gold.jpg", specs: ["Case: 40 mm yellow-gold-tone steel", "Bracelet: yellow-gold-tone links", "Bezel: fluted", "Dial: black with gold, silver, copper and orange tiger stripes", "Crystal: sapphire", "Water resistance: 100 m", "Movement: automatic", "Sizes: 38 mm, 40 mm, 42 mm"], sizeGroups: { Male: tsWatchSizes, Female: tsWatchSizes }, stock: 5, active: true, addedAt: tsSeedAdded(0) },
    { id: "ts-watch-steel-multi", name: "Tiger Striped Steel & Rose Tiger-Dial Watch", category: "Watches", description: "Two-tone automatic watch with brushed steel outer links, rose-gold-tone inner links and a black dial layered with tiger stripes in gold, silver, copper and orange. Fluted bezel, sapphire crystal, luminous markers and 100 m water resistance.", price: 1290, xp: 258000, photo: "./photos/store-watch-steel-multi.jpg", specs: ["Case: 40 mm two-tone steel", "Bracelet: steel and rose-gold-tone links", "Bezel: fluted", "Dial: black with gold, silver, copper and orange tiger stripes", "Crystal: sapphire", "Water resistance: 100 m", "Movement: automatic", "Sizes: 38 mm, 40 mm, 42 mm"], sizeGroups: { Male: tsWatchSizes, Female: tsWatchSizes }, stock: 6, active: true, addedAt: tsSeedAdded(0) },
    { id: "ts-tiger-watch", name: "Tiger Striped Black & Copper Watch", category: "Watches", description: "Black automatic sports watch with a copper tiger-stripe dial, bold luminous markers, black bezel and a matching black link bracelet. Sapphire crystal, date window and 100 m water resistance.", price: 590, xp: 118000, photo: "./photos/store-tiger-watch.jpg", specs: ["Case: 40 mm black steel", "Bracelet: black link bracelet", "Bezel: black", "Dial: copper tiger stripes", "Crystal: sapphire", "Water resistance: 100 m", "Movement: automatic", "Sizes: 38 mm, 40 mm, 42 mm"], sizeGroups: { Male: tsWatchSizes, Female: tsWatchSizes }, stock: 8, active: true, addedAt: tsSeedAdded(0) },
    { id: "ts-watch-black-gold", name: "Tiger Striped Black & Gold Tiger-Dial Watch", category: "Watches", description: "Matte black automatic watch with a black link bracelet, ribbed bezel and a black dial layered with tiger stripes in gold, copper, orange and silver. Sapphire crystal, luminous markers and 100 m water resistance.", price: 890, xp: 178000, photo: "./photos/store-watch-black-gold.jpg", specs: ["Case: 40 mm matte black steel", "Bracelet: black link bracelet", "Bezel: ribbed", "Dial: black with gold, copper, orange and silver tiger stripes", "Crystal: sapphire", "Water resistance: 100 m", "Movement: automatic", "Sizes: 38 mm, 40 mm, 42 mm"], sizeGroups: { Male: tsWatchSizes, Female: tsWatchSizes }, stock: 6, active: true, addedAt: tsSeedAdded(0) },
    { id: "ts-watch-diamond-steel", name: "Tiger Striped Diamond Bezel Steel Watch", category: "Watches", description: "Steel automatic watch with a factory-set diamond bezel of round brilliant-cut stones (about 1.1 ct total), diamond hour markers and a black and orange tiger-stripe dial. Sapphire crystal, date window and 100 m water resistance.", price: 1490, xp: 298000, photo: "./photos/store-watch-diamond-steel.jpg", specs: ["Case: 40 mm steel", "Bracelet: steel links", "Bezel: factory-set diamonds, about 1.1 ct", "Dial: black and orange tiger stripes with diamond hour markers", "Crystal: sapphire", "Water resistance: 100 m", "Movement: automatic", "Sizes: 38 mm, 40 mm, 42 mm"], sizeGroups: { Male: tsWatchSizes, Female: tsWatchSizes }, stock: 4, active: true, addedAt: tsSeedAdded(0) },
    { id: "ts-watch-diamond-rose", name: "Tiger Striped Diamond Bezel Rose Gold Watch", category: "Watches", description: "Rose-gold-tone automatic watch with a pav\u00e9 diamond bezel and diamond hour markers (about 2.0 ct total) framing a black, orange and copper tiger-stripe dial. Sapphire crystal and 100 m water resistance.", price: 1790, xp: 358000, photo: "./photos/store-watch-diamond-rose.jpg", specs: ["Case: 40 mm rose-gold-tone steel", "Bracelet: rose-gold-tone links", "Bezel: pav\u00e9 diamonds, about 2.0 ct total", "Dial: black, orange and copper tiger stripes with diamond hour markers", "Crystal: sapphire", "Water resistance: 100 m", "Movement: automatic", "Sizes: 38 mm, 40 mm, 42 mm"], sizeGroups: { Male: tsWatchSizes, Female: tsWatchSizes }, stock: 4, active: true, addedAt: tsSeedAdded(0) },
    { id: "ts-watch-diamond-yellow", name: "Tiger Striped Full Pav\u00e9 Diamond Yellow Gold Watch", category: "Watches", description: "Yellow-gold-tone automatic watch fully set with pav\u00e9 diamonds across the bezel, dial and bracelet links (about 4.5 ct total), with a tiger-stripe enamel motif through the dial. Sapphire crystal and 100 m water resistance.", price: 1990, xp: 398000, photo: "./photos/store-watch-diamond-yellow.jpg", specs: ["Case: 40 mm yellow-gold-tone steel", "Bracelet: yellow-gold-tone links set with pav\u00e9 diamonds", "Bezel: pav\u00e9 diamonds", "Diamonds: about 4.5 ct total", "Dial: tiger-stripe enamel motif", "Crystal: sapphire", "Water resistance: 100 m", "Movement: automatic", "Sizes: 38 mm, 40 mm, 42 mm"], sizeGroups: { Male: tsWatchSizes, Female: tsWatchSizes }, stock: 4, active: true, addedAt: tsSeedAdded(0) },
    { id: "ts-necklace-diamond-solitaire", name: "Tiger Striped 0.50 ct Diamond Pendant Necklace", category: "Jewelry", description: "18K rose-gold-tone chain with a single 0.50 ct round brilliant-cut diamond in a four-prong setting and a small orange and black enamel tiger-stripe bail. Adjustable clasp. Benchmarked to diamond pendant necklaces from Tiffany & Co. and Cartier at about $1,250\u2013$12,000.", price: 8900, xp: 1780000, photo: "./photos/store-necklace-diamond-solitaire.jpg", sizeGroups: { Male: tsMensChainSizes, Female: tsWomensChainSizes }, stock: 6, active: true, addedAt: tsSeedAdded(0) },
    { id: "ts-necklace-diamond-pave", name: "Tiger Striped 1.00 ct Pav\u00E9 Diamond Necklace", category: "Jewelry", description: "18K rose-gold-tone necklace with a tiger-stripe pendant set with 1.00 ct total of pav\u00E9 diamonds and black and orange enamel channels. Adjustable clasp. Benchmarked to pav\u00E9 diamond necklaces from Tiffany & Co. and Cartier at about $6,400\u2013$25,100.", price: 19500, xp: 3900000, photo: "./photos/store-necklace-diamond-pave.jpg", sizeGroups: { Male: tsMensChainSizes, Female: tsWomensChainSizes }, stock: 5, active: true, addedAt: tsSeedAdded(0) },
    { id: "ts-necklace-diamond-riviera", name: "Tiger Striped 3.00 ct Diamond Riviera Necklace", category: "Jewelry", description: "Graduated diamond riviera necklace in 18K rose-gold-tone settings with 3.00 ct total of round brilliant-cut diamonds and a small tiger-head clasp. Adjustable clasp. Benchmarked to high-jewelry diamond necklaces from Bulgari and Van Cleef & Arpels at about $25,100\u2013$94,500.", price: 58500, xp: 11700000, photo: "./photos/store-necklace-diamond-riviera.jpg", sizeGroups: { Male: tsMensChainSizes, Female: tsWomensChainSizes }, stock: 4, active: true, addedAt: tsSeedAdded(0) },
    { id: "ts-shirt", name: "Tiger striped shirt", category: "Clothing", description: "Short-sleeve Tiger striped shirt in copper, white and black.", price: 25, xp: 5000, photo: "./photos/store-shirt.jpg", sizeGroups: { Male: tsMensTops, Female: tsWomensTops }, active: true },
    { id: "ts-summer-sweater", name: "Tiger striped summer sweater", category: "Clothing", description: "Light knit Tiger striped summer sweater.", price: 75, xp: 15000, photo: "./photos/store-summer-sweater.jpg", sizeGroups: { Male: tsMensTops, Female: tsWomensTops }, active: true },
    { id: "ts-sweat-pants", name: "Tiger striped sweat pants", category: "Clothing", description: "Fleece Tiger striped sweat pants with a drawstring waist.", price: 55, xp: 12000, photo: "./photos/store-sweat-pants.jpg", sizeGroups: { Male: tsMensPants, Female: tsWomensPants }, active: true },
    { id: "ts-winter-jacket", name: "Tiger striped winter jacket", category: "Clothing", description: "Warm Tiger striped winter jacket with a full zip and hood.", price: 160, xp: 32000, photo: "./photos/store-winter-jacket.jpg", sizeGroups: { Male: tsMensTops, Female: tsWomensTops }, active: true },
    { id: "ts-running-shoes", name: "Tiger striped running shoes", category: "Footwear", description: "Cushioned Tiger striped running shoes in every half size.", price: 140, xp: 21000, photo: "./photos/store-running-shoes.jpg", sizeGroups: { Male: tsMensShoeSizes, Female: tsWomensShoeSizes }, active: true },
    { id: "ts-skate-shoes", name: "Tiger striped skate shoes", category: "Footwear", description: "Flat-sole Tiger striped skate shoes in every half size.", price: 180, xp: 24000, photo: "./photos/store-skate-shoes.jpg", sizeGroups: { Male: tsMensShoeSizes, Female: tsWomensShoeSizes }, active: true },
    { id: "ts-work-boots", name: "Tiger striped work boots", category: "Footwear", description: "Hard-wearing Tiger striped work boots with a lug sole.", price: 230, xp: 46000, photo: "./photos/store-work-boots.jpg", sizeGroups: { Male: tsMensShoeSizes, Female: tsWomensShoeSizes }, active: true },
    { id: "ts-hat", name: "Tiger striped hat", category: "Headwear", description: "Tiger striped hat with an adjustable back.", price: 60, xp: 13000, photo: "./photos/store-hat.jpg", sizeGroups: { Male: tsHatSizes, Female: tsHatSizes }, active: true },
    { id: "ts-necklace", name: "Tiger striped copper and black necklace", category: "Jewelry", description: "Tiger striped copper and black pendant on a copper chain.", price: 45, xp: 9000, photo: "./photos/store-necklace.jpg", sizeGroups: { Male: tsMensChainSizes, Female: tsWomensChainSizes }, active: true },
    { id: "ts-chain", name: "Tiger striped copper engraved chain", category: "Jewelry", description: "Braided copper chain with an engraved tiger stripe.", price: 50, xp: 10000, photo: "./photos/store-chain.jpg", sizeGroups: { Male: tsMensChainSizes, Female: tsWomensChainSizes }, active: true },
    { id: "ts-ring", name: "Tiger striped copper engraved ring", category: "Jewelry", description: "Tiger striped copper engraved ring in full and half sizes.", price: 35, xp: 7000, photo: "./photos/store-ring.jpg", sizeGroups: { Male: tsMensRingSizes, Female: tsWomensRingSizes }, active: true },
    { id: "ts-socks", name: "Tiger striped socks", category: "Accessories", description: "Tiger striped socks sized by shoe size.", price: 15, xp: 4000, photo: "./photos/store-socks.jpg", sizeGroups: { Male: ["S/M (US 6\u20139)", "L/XL (US 10\u201313)", "XXL (US 14\u201316)"], Female: ["S/M (US 5\u20138)", "L/XL (US 9\u201312)", "XXL (US 13\u201315)"] }, active: true },
    { id: "ts-shoelaces", name: "Tiger striped shoelaces", category: "Accessories", description: "Tiger striped shoelaces in six lengths.", price: 10, xp: 2000, photo: "./photos/store-shoelaces.jpg", sizeGroups: { Male: tsShoelaceSizes, Female: tsShoelaceSizes }, active: true },
    { id: "ts-bandana", name: "Tiger striped bandana", category: "Accessories", description: "Tiger striped bandana in one square size.", price: 18, xp: 3600, photo: "./photos/store-bandana.jpg", sizeGroups: { Male: tsBandaSizes, Female: tsBandaSizes }, active: true },
    { id: "ts-rubber-bracelet", name: "Tiger striped rubber bracelet", category: "Accessories", description: "Tiger striped rubber bracelet in three wrist sizes.", price: 8, xp: 1600, photo: "./photos/store-rubber-bracelet.jpg", sizeGroups: { Male: tsBraceletSizes, Female: tsBraceletSizes }, active: true },
    { id: "ts-business-cards", name: "Tiger striped business cards", category: "Stationery", description: "Tiger striped business cards, standard card size.", price: 30, xp: 6000, photo: "./photos/store-business-cards.jpg", sizeGroups: { Male: tsCardsSizes, Female: tsCardsSizes }, active: true },
    { id: "ts-polo-shirt", name: "Tiger striped polo shirt", category: "Clothing", description: "Short-sleeve Tiger striped polo with a three-button placket.", price: 45, xp: 9000, photo: "./photos/store-polo-shirt.jpg", sizeGroups: { Male: tsMensTops, Female: tsWomensTops }, active: true, addedAt: tsSeedAdded(4) },
    { id: "ts-toque", name: "Tiger striped beanie", category: "Headwear", description: "Knit Tiger striped beanie with a folded cuff.", price: 30, xp: 6000, photo: "./photos/store-toque.jpg", sizeGroups: { Male: tsHatSizes, Female: tsHatSizes }, active: true, addedAt: tsSeedAdded(5) },
    { id: "ts-work-gloves", name: "Tiger striped work gloves", category: "Safety", description: "Grip-palm Tiger striped work gloves for cold and rough jobs.", price: 35, xp: 7000, photo: "./photos/store-work-gloves.jpg", sizeGroups: { Male: tsGloveSizes, Female: tsGloveSizes }, active: true, addedAt: tsSeedAdded(3) },
    { id: "ts-hivis-vest", name: "Tiger striped hi-vis vest", category: "Safety", description: "High-visibility Tiger striped work vest with reflective bands.", price: 45, xp: 9000, photo: "./photos/store-hivis-vest.jpg", sizeGroups: { Male: tsVestMensSizes, Female: tsVestWomensSizes }, active: true, addedAt: tsSeedAdded(4) },
    { id: "ts-tumbler", name: "Tiger striped insulated tumbler", category: "Accessories", description: "Stainless insulated tumbler that keeps coffee hot on the job site.", price: 28, xp: 5600, photo: "./photos/store-tumbler.jpg", sizeGroups: { Male: ["One size (20 oz)"], Female: ["One size (20 oz)"] }, active: true, addedAt: tsSeedAdded(2) },
    { id: "ts-sticker-pack", name: "Tiger striped sticker pack", category: "Accessories", description: "Five weather-proof Tiger striped stickers for the truck, the cooler and the toolbox.", price: 10, xp: 2000, photo: "./photos/store-sticker-pack.jpg", sizeGroups: { Male: ["One size (5 stickers)"], Female: ["One size (5 stickers)"] }, active: true, addedAt: tsSeedAdded(1) },
    { id: "ts-field-notebook", name: "Tiger striped field notebook", category: "Stationery", description: "Pocket notebook with lined pages for job notes and measurements.", price: 18, xp: 3600, photo: "./photos/store-field-notebook.jpg", sizeGroups: { Male: ["One size (5 \xD7 8 in)"], Female: ["One size (5 \xD7 8 in)"] }, active: true, addedAt: tsSeedAdded(3) },
    { id: "ts-tool-bag", name: "Tiger striped tool bag", category: "Accessories", description: "Heavy canvas tool bag with a wide mouth and shoulder strap.", price: 95, xp: 19000, photo: "./photos/store-tool-bag.jpg", sizeGroups: { Male: ["One size (20 in)"], Female: ["One size (20 in)"] }, active: true, addedAt: tsSeedAdded(6) },
    { id: "ts-hoodie", name: "Tiger striped pullover hoodie", category: "Clothing", description: "Warm Tiger striped pullover hoodie with a front pocket and drawstring hood.", price: 85, xp: 17000, photo: "./photos/store-hoodie.jpg", sizeGroups: { Male: tsMensTops, Female: tsWomensTops }, stock: 6, active: true, addedAt: tsSeedAdded(2) },
    { id: "ts-safety-glasses", name: "Tiger striped safety glasses", category: "Safety", description: "Clear wrap-around safety glasses with black temples and copper-orange accents.", price: 22, xp: 4400, photo: "./photos/store-safety-glasses.jpg", sizeGroups: { Male: ["One size"], Female: ["One size"] }, stock: 8, active: true, addedAt: tsSeedAdded(2) },
    { id: "ts-knee-pads", name: "Tiger striped knee pads", category: "Safety", description: "Heavy-duty knee pads with hard caps and copper-orange stitching.", price: 40, xp: 8000, photo: "./photos/store-knee-pads.jpg", sizeGroups: { Male: ["One size (adjustable)"], Female: ["One size (adjustable)"] }, stock: 5, active: true, addedAt: tsSeedAdded(1) },
    { id: "ts-hard-hat", name: "Tiger striped hard hat", category: "Safety", description: "Hard hat with a copper-orange and black striped band and an adjustable ratchet.", price: 38, xp: 7600, photo: "./photos/store-hard-hat.jpg", sizeGroups: { Male: ["One size (adjustable)"], Female: ["One size (adjustable)"] }, stock: 4, active: true, addedAt: tsSeedAdded(2) },
    { id: "ts-cut-gloves", name: "Tiger striped cut-resistant gloves", category: "Safety", description: "Cut-resistant work gloves with copper-orange knit accents and a grippy palm.", price: 24, xp: 4800, photo: "./photos/store-cut-gloves.jpg", sizeGroups: { Male: tsGloveSizes, Female: tsGloveSizes }, stock: 7, active: true, addedAt: tsSeedAdded(3) },
    { id: "ts-ear-plugs", name: "Tiger striped ear plugs", category: "Safety", description: "Orange foam ear plugs with a small black carrying case for noisy job sites.", price: 6, xp: 1200, photo: "./photos/store-ear-plugs.jpg", sizeGroups: { Male: ["One size (pair with case)"], Female: ["One size (pair with case)"] }, stock: 12, active: true, addedAt: tsSeedAdded(1) },
    { id: "ts-hivis-hoodie", name: "Tiger striped hi-vis hoodie", category: "Clothing", description: "Hi-visibility Tiger striped pullover hoodie with reflective bands across the chest and sleeves.", price: 95, xp: 19000, photo: "./photos/store-hivis-hoodie.jpg", sizeGroups: { Male: tsMensTops, Female: tsWomensTops }, stock: 7, active: true, addedAt: tsSeedAdded(2) },
    { id: "ts-work-shirt", name: "Tiger striped long-sleeve work shirt", category: "Clothing", description: "Long-sleeve Tiger striped work shirt in tough cotton twill with a button front.", price: 45, xp: 9000, photo: "./photos/store-work-shirt.jpg", sizeGroups: { Male: tsMensTops, Female: tsWomensTops }, stock: 10, active: true, addedAt: tsSeedAdded(3) },
    { id: "ts-performance-tee", name: "Tiger striped performance T-shirt", category: "Clothing", description: "Light quick-dry Tiger striped performance T-shirt for warm days on the job.", price: 35, xp: 7000, photo: "./photos/store-performance-tee.jpg", sizeGroups: { Male: tsMensTops, Female: tsWomensTops }, stock: 12, active: true, addedAt: tsSeedAdded(4) },
    { id: "ts-insulated-overalls", name: "Tiger striped insulated overalls", category: "Clothing", description: "Insulated Tiger striped bib overalls with a zip front, shoulder straps and reinforced knees.", price: 120, xp: 24000, photo: "./photos/store-insulated-overalls.jpg", sizeGroups: { Male: tsMensPants, Female: tsWomensPants }, stock: 6, active: true, addedAt: tsSeedAdded(5) },
    { id: "ts-neck-gaiter", name: "Tiger striped neck gaiter", category: "Safety", description: "Soft Tiger striped neck gaiter that pulls up over the nose for cold or dusty sites.", price: 20, xp: 4000, photo: "./photos/store-neck-gaiter.jpg", sizeGroups: { Male: ["One size"], Female: ["One size"] }, stock: 10, active: true, addedAt: tsSeedAdded(2) },
    { id: "ts-cooling-towel", name: "Tiger striped cooling towel", category: "Safety", description: "Cooling towel in Tiger stripes that stays cool when wet on hot days.", price: 18, xp: 3600, photo: "./photos/store-cooling-towel.jpg", sizeGroups: { Male: ["One size (12 \xD7 32 in)"], Female: ["One size (12 \xD7 32 in)"] }, stock: 9, active: true, addedAt: tsSeedAdded(1) },
    { id: "ts-tape-measure", name: "Tiger striped tape measure", category: "Tools", description: "25-foot tape measure in a Tiger striped case with a belt clip and lock.", price: 16, xp: 3200, photo: "./photos/store-tape-measure.jpg", sizeGroups: { Male: ["One size (25 ft)"], Female: ["One size (25 ft)"] }, stock: 11, active: true, addedAt: tsSeedAdded(2) },
    { id: "ts-flashlight", name: "Tiger striped flashlight", category: "Tools", description: "Pocket LED flashlight with a Tiger striped body and a metal pocket clip.", price: 28, xp: 5600, photo: "./photos/store-flashlight.jpg", sizeGroups: { Male: ["One size (LED)"], Female: ["One size (LED)"] }, stock: 8, active: true, addedAt: tsSeedAdded(3) },
    { id: "ts-tool-pouch", name: "Tiger striped tool pouch", category: "Tools", description: "Belt tool pouch with Tiger striped trim and pockets for hand tools.", price: 32, xp: 6400, photo: "./photos/store-tool-pouch.jpg", sizeGroups: { Male: ["One size"], Female: ["One size"] }, stock: 7, active: true, addedAt: tsSeedAdded(4) },
    { id: "ts-phone-mount", name: "Tiger striped phone mount", category: "Tools", description: "Phone mount for a truck cab or work bench with a Tiger striped grip.", price: 24, xp: 4800, photo: "./photos/store-phone-mount.jpg", sizeGroups: { Male: ["One size"], Female: ["One size"] }, stock: 9, active: true, addedAt: tsSeedAdded(1) },
    { id: "ts-water-bottle", name: "Tiger striped water bottle", category: "Tools", description: "Wide-mouth Tiger striped water bottle that holds 750 ml for the job site.", price: 22, xp: 4400, photo: "./photos/store-water-bottle.jpg", sizeGroups: { Male: ["One size (750 ml)"], Female: ["One size (750 ml)"] }, stock: 10, active: true, addedAt: tsSeedAdded(2) },
    { id: "ts-lunch-bag", name: "Tiger striped lunch bag", category: "Tools", description: "Insulated Tiger striped lunch bag with a shoulder strap and front pocket.", price: 25, xp: 5000, photo: "./photos/store-lunch-bag.jpg", sizeGroups: { Male: ["One size"], Female: ["One size"] }, stock: 8, active: true, addedAt: tsSeedAdded(3) },
    { id: "ts-cooler", name: "Tiger striped cooler", category: "Tools", description: "Hard-sided Tiger striped cooler that keeps ice all day on site.", price: 65, xp: 13000, photo: "./photos/store-cooler.jpg", sizeGroups: { Male: ["One size (24 L)"], Female: ["One size (24 L)"] }, stock: 5, active: true, addedAt: tsSeedAdded(4) },
    { id: "ts-keychain", name: "Tiger striped keychain", category: "Accessories", description: "Metal Tiger striped keychain with a split ring for truck keys.", price: 8, xp: 1600, photo: "./photos/store-keychain.jpg", sizeGroups: { Male: ["One size"], Female: ["One size"] }, stock: 22, active: true, addedAt: tsSeedAdded(1) },
    { id: "ts-can-cooler", name: "Tiger striped can cooler", category: "Accessories", description: "Neoprene can cooler in Tiger stripes for cold drinks on site.", price: 10, xp: 2000, photo: "./photos/store-can-cooler.jpg", sizeGroups: { Male: ["One size (355 ml can)"], Female: ["One size (355 ml can)"] }, stock: 18, active: true, addedAt: tsSeedAdded(2) },
    { id: "ts-patch", name: "Tiger striped patch", category: "Accessories", description: "Embroidered Tiger striped iron-on patch for a jacket, hoodie or cap.", price: 7, xp: 1400, photo: "./photos/store-patch.jpg", sizeGroups: { Male: ["One size (3 in)"], Female: ["One size (3 in)"] }, stock: 24, active: true, addedAt: tsSeedAdded(1) },
    { id: "ts-car-magnet", name: "Tiger striped car magnet", category: "Accessories", description: "Weather-proof Tiger striped magnet for a truck door or tailgate.", price: 9, xp: 1800, photo: "./photos/store-car-magnet.jpg", sizeGroups: { Male: ["One size (4 in)"], Female: ["One size (4 in)"] }, stock: 16, active: true, addedAt: tsSeedAdded(3) },
    { id: "ts-cap", name: "Tiger Striped cap", category: "Headwear", description: "Everyday Tiger Striped cap for homeowners and fans, with an adjustable strap.", price: 28, xp: 5600, photo: "./photos/store-cap.jpg", sizeGroups: { Male: tsHatSizes, Female: tsHatSizes }, stock: 12, active: true, addedAt: tsSeedAdded(2) },
    { id: "ts-gift-card-25", name: "Tiger Striped gift card $25", category: "Gift Cards", description: "Tiger Striped Store gift card for $25, good for clothing, safety gear and small gifts.", price: 25, xp: 5000, photo: "./photos/store-gift-card.jpg", sizeGroups: { Male: ["One size ($25)"], Female: ["One size ($25)"] }, stock: 15, active: true, addedAt: tsSeedAdded(1) },
    { id: "ts-gift-card-50", name: "Tiger Striped gift card $50", category: "Gift Cards", description: "Tiger Striped Store gift card for $50, good for clothing, safety gear and small gifts.", price: 50, xp: 10000, photo: "./photos/store-gift-card.jpg", sizeGroups: { Male: ["One size ($50)"], Female: ["One size ($50)"] }, stock: 10, active: true, addedAt: tsSeedAdded(2) },
    { id: "ts-gift-card-100", name: "Tiger Striped gift card $100", category: "Gift Cards", description: "Tiger Striped Store gift card for $100, good for clothing, safety gear and small gifts.", price: 100, xp: 20000, photo: "./photos/store-gift-card.jpg", sizeGroups: { Male: ["One size ($100)"], Female: ["One size ($100)"] }, stock: 6, active: true, addedAt: tsSeedAdded(3) },
    { id: "ts-gift-card-10", name: "Tiger Striped gift card $10", category: "Gift Cards", description: "Tiger Striped Store gift card for $10. We email a QR code; scan it on a signed-in device to add $10 store credit.", price: 10, xp: 2000, photo: "./photos/store-gift-card.jpg", sizeGroups: { Male: ["One size ($10)"], Female: ["One size ($10)"] }, stock: 99, active: true, addedAt: tsSeedAdded(220) },
    { id: "ts-gift-card-35", name: "Tiger Striped gift card $35", category: "Gift Cards", description: "Tiger Striped Store gift card for $35. We email a QR code; scan it on a signed-in device to add $35 store credit.", price: 35, xp: 7000, photo: "./photos/store-gift-card.jpg", sizeGroups: { Male: ["One size ($35)"], Female: ["One size ($35)"] }, stock: 99, active: true, addedAt: tsSeedAdded(220) },
    { id: "ts-gift-card-500", name: "Tiger Striped gift card $500", category: "Gift Cards", description: "Tiger Striped Store gift card for $500. We email a QR code; scan it on a signed-in device to add $500 store credit.", price: 500, xp: 100000, photo: "./photos/store-gift-card.jpg", sizeGroups: { Male: ["One size ($500)"], Female: ["One size ($500)"] }, stock: 99, active: true, addedAt: tsSeedAdded(220) },
    { id: "ts-gift-card-1000", name: "Tiger Striped gift card $1,000", category: "Gift Cards", description: "Tiger Striped Store gift card for $1,000. We email a QR code; scan it on a signed-in device to add $1,000 store credit.", price: 1000, xp: 200000, photo: "./photos/store-gift-card.jpg", sizeGroups: { Male: ["One size ($1,000)"], Female: ["One size ($1,000)"] }, stock: 99, active: true, addedAt: tsSeedAdded(220) },
    { id: "ts-mug", name: "Tiger Striped TS logo mug", category: "Mugs", description: "White 11 oz ceramic coffee mug with the black and copper TS logo and tiger stripes.", price: 18, xp: 3600, photo: "./photos/store-mug.jpg", sizeGroups: { Male: ["One size (11 oz)"], Female: ["One size (11 oz)"] }, stock: 12, active: true, addedAt: tsSeedAdded(1) },
    { id: "ts-travel-mug", name: "Tiger Striped TS logo travel mug", category: "Mugs", description: "Stainless 16 oz travel mug with a black lid, tiger stripes and the TS logo.", price: 28, xp: 5600, photo: "./photos/store-travel-mug.jpg", sizeGroups: { Male: ["One size (16 oz)"], Female: ["One size (16 oz)"] }, stock: 9, active: true, addedAt: tsSeedAdded(2) },
    { id: "ts-camp-mug", name: "Tiger Striped TS logo camp mug", category: "Mugs", description: "White enamel 12 oz camp mug with a dark rim, tiger stripes and the TS logo.", price: 22, xp: 4400, photo: "./photos/store-camp-mug.jpg", sizeGroups: { Male: ["One size (12 oz)"], Female: ["One size (12 oz)"] }, stock: 8, active: true, addedAt: tsSeedAdded(3) },
    { id: "ts-mug-set", name: "Tiger Striped TS logo mug gift set", category: "Mugs", description: "Gift box with two TS logo mugs and two striped coasters.", price: 40, xp: 8000, photo: "./photos/store-mug-set.jpg", sizeGroups: { Male: ["One size (2 mugs + 2 coasters)"], Female: ["One size (2 mugs + 2 coasters)"] }, stock: 6, active: true, addedAt: tsSeedAdded(1) },
    { id: "ts-power-bank", name: "Tiger striped power bank", category: "Devices", description: "Slim 10,000 mAh power bank with copper tiger stripes and a USB port for the job site.", price: 45, xp: 9000, photo: "./photos/store-power-bank.jpg", photos: ["./photos/store-power-bank-2.jpg", "./photos/store-power-bank-3.jpg", "./photos/store-power-bank-4.jpg"], gallerySeed: 2, sizeGroups: { Male: ["One size (10,000 mAh)"], Female: ["One size (10,000 mAh)"] }, stock: 8, active: true, addedAt: tsSeedAdded(1) },
    { id: "ts-phone-charger", name: "Tiger striped phone charger", category: "Devices", description: "Fast wall charger with a USB cable and a tiger striped plug body.", price: 32, xp: 6400, photo: "./photos/store-phone-charger.jpg", photos: ["./photos/store-phone-charger-2.jpg", "./photos/store-phone-charger-3.jpg", "./photos/store-phone-charger-4.jpg"], gallerySeed: 2, sizeGroups: { Male: ["One size (cable included)"], Female: ["One size (cable included)"] }, stock: 10, active: true, addedAt: tsSeedAdded(2) },
    { id: "ts-bt-speaker", name: "Tiger striped Bluetooth speaker", category: "Devices", description: "Rugged portable Bluetooth speaker with a copper tiger stripe grille and carry strap.", price: 58, xp: 11600, photo: "./photos/store-bt-speaker.jpg", photos: ["./photos/store-bt-speaker-2.jpg", "./photos/store-bt-speaker-3.jpg", "./photos/store-bt-speaker-4.jpg"], gallerySeed: 2, sizeGroups: { Male: ["One size"], Female: ["One size"] }, stock: 6, active: true, addedAt: tsSeedAdded(3) },
    { id: "ts-earbuds", name: "Tiger striped wireless earbuds", category: "Devices", description: "Wireless earbuds in a charging case with copper tiger stripe accents and the TS logo.", price: 75, xp: 15000, photo: "./photos/store-earbuds.jpg", photos: ["./photos/store-earbuds-2.jpg", "./photos/store-earbuds-3.jpg", "./photos/store-earbuds-4.jpg"], gallerySeed: 2, sizeGroups: { Male: ["One size"], Female: ["One size"] }, stock: 5, active: true, addedAt: tsSeedAdded(2) },
    { id: "ts-wireless-charger", name: "Tiger striped wireless charging pad", category: "Devices", description: "Slim Qi wireless charging pad with a copper tiger stripe face for the desk, the truck or the job trailer.", price: 40, xp: 8000, photo: "./photos/store-wireless-charger.jpg", photos: ["./photos/store-wireless-charger-2.jpg", "./photos/store-wireless-charger-3.jpg", "./photos/store-wireless-charger-4.jpg"], gallerySeed: 2, sizeGroups: { Male: ["One size (15 W)"], Female: ["One size (15 W)"] }, stock: 8, active: true, addedAt: tsSeedAdded(2) },
    { id: "ts-rugged-case", name: "Tiger striped rugged phone case", category: "Devices", description: "Shock-absorbing phone case in matte black with copper tiger stripes and raised camera and screen edges.", price: 28, xp: 5600, photo: "./photos/store-rugged-case.jpg", photos: ["./photos/store-rugged-case-2.jpg", "./photos/store-rugged-case-3.jpg", "./photos/store-rugged-case-4.jpg"], gallerySeed: 2, sizeGroups: { Male: ["One size"], Female: ["One size"] }, stock: 10, active: true, addedAt: tsSeedAdded(3) },
    { id: "ts-bt-tracker", name: "Tiger striped Bluetooth tracker", category: "Devices", description: "Round Bluetooth tracker with a steel key ring and copper tiger stripes for keys, tools and the toolbox.", price: 35, xp: 7000, photo: "./photos/store-bt-tracker.jpg", photos: ["./photos/store-bt-tracker-2.jpg", "./photos/store-bt-tracker-3.jpg", "./photos/store-bt-tracker-4.jpg"], gallerySeed: 2, sizeGroups: { Male: ["One size"], Female: ["One size"] }, stock: 12, active: true, addedAt: tsSeedAdded(3) },
    { id: "ts-work-light", name: "Tiger striped rechargeable work light", category: "Devices", description: "Compact rechargeable LED work light with a folding stand, a clip and copper tiger stripes for attics and crawl spaces.", price: 52, xp: 10400, photo: "./photos/store-work-light.jpg", photos: ["./photos/store-work-light-2.jpg", "./photos/store-work-light-3.jpg", "./photos/store-work-light-4.jpg"], gallerySeed: 2, sizeGroups: { Male: ["One size"], Female: ["One size"] }, stock: 6, active: true, addedAt: tsSeedAdded(4) }
  ];
  var tigerStoreCash = (v) => {
    if (v === null || v === undefined || v === "") return null;
    const n = round2(Number(v));
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  var tigerStoreXp = (v) => {
    if (v === null || v === undefined || v === "") return null;
    const n = Math.round(Number(v));
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  /* XP owed for a cart or item when the buyer has a super token to upgrade the
     order (10% off the XP total). Used so a buyer with enough XP after the
     upgrade can still add the item and reach the cart checkbox. */
  var tsXpNetWithUpgrade = (xp, spender) => {
    const base = Math.max(0, Math.round(Number(xp) || 0));
    if (!base || !spender) return base;
    return superUpgradeTokens(spender.kind, spender.partnerId) >= 1 ? base - Math.floor(base * XP_STORE_SUPER_UPGRADE.pct) : base;
  };
  var tigerStoreStock = (v) => {
    if (v === null || v === undefined || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 && Math.round(n) === n ? n : null;
  };
  /* "New" marks an item added in the last 30 days. Seeded new merchandise and
     items the administrator adds get an addedAt date, so the badge drops off
     by itself after 30 days. */
  var TS_STORE_NEW_DAYS = 30;
  var tigerStoreIsNew = (item) => {
    if (!item) return false;
    const at = Date.parse(String(item.addedAt || ""));
    if (!Number.isFinite(at)) return false;
    const age = Date.now() - at;
    return age >= -864e5 && age <= TS_STORE_NEW_DAYS * 864e5;
  };
  var tigerStoreCatIcon = (cat) => cat === "Watches" ? "clock" : cat === "Footwear" ? "target" : cat === "Stationery" ? "file" : cat === "Jewelry" ? "spark" : cat === "Headwear" || cat === "Mugs" ? "home" : cat === "Devices" ? "bolt" : cat === "Safety" ? "shield" : "card";
  var tsStoreSortOptions = [
    { id: "featured", label: "Featured" },
    { id: "price-asc", label: "Price: low to high" },
    { id: "price-desc", label: "Price: high to low" },
    { id: "xp-asc", label: "XP: low to high" },
    { id: "xp-desc", label: "XP: high to low" }
  ];
  var tsStoreUi = { q: "", cat: "All", sort: "featured" };
  var tsStoreSortId = (sort) => tsStoreSortOptions.some((o) => o.id === sort) ? sort : "featured";
  var tsStoreSortValue = (item, sort) => sort === "price-asc" || sort === "price-desc" ? tigerStoreCash(item.price) : tigerStoreXp(item.xp);
  var tsStoreSortCompare = (a, b, sort) => {
    const av = tsStoreSortValue(a, sort);
    const bv = tsStoreSortValue(b, sort);
    if (av === null && bv === null) return 0;
    if (av === null) return 1;
    if (bv === null) return -1;
    if (av === bv) return 0;
    return (av - bv) * (/-desc$/.test(sort) ? -1 : 1);
  };
  var tsStoreSearchWords = (q) => String(q || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  var tsStoreItemSearchText = (item) => [item?.name || "", item?.description || "", item?.category || "Other"].join(" ").toLowerCase();
  var tigerStoreMatches = (item, q, cat) => {
    if (!item || item.active === false) return false;
    if (cat && cat !== "All" && String(item.category || "Other") !== cat) return false;
    const words = tsStoreSearchWords(q);
    if (!words.length) return true;
    const hay = tsStoreItemSearchText(item);
    return words.every((w) => hay.includes(w));
  };
  var TS_DEFAULT_LOW_STOCK = 3;
  var tigerStoreLowLevel = (item) => {
    const n = Number(item && item.lowStockAt);
    return Number.isFinite(n) && n >= 1 && n <= 999 && Math.round(n) === n ? n : TS_DEFAULT_LOW_STOCK;
  };
  var tigerStoreLowStock = (items) => (Array.isArray(items) ? items : []).filter((item) => item && item.active !== false && tigerStoreStock(item.stock) !== null && tigerStoreStock(item.stock) <= tigerStoreLowLevel(item)).sort((a, b) => tigerStoreStock(a.stock) - tigerStoreStock(b.stock) || String(a.name || "").localeCompare(String(b.name || "")));
  var tigerStoreReturnReasons = ["Wrong size", "Damaged item", "Wrong item", "Changed mind", "Other"];
  /* Sales summary date ranges run on the local day of each order: this week
     starts on Monday, this month on the 1st, last month is the full month before. */
  var TIGER_STORE_SALES_RANGES = [
    { id: "all", label: "All time" },
    { id: "week", label: "This week" },
    { id: "month", label: "This month" },
    { id: "last-month", label: "Last month" }
  ];
  var tsStoreSummaryRange = "all";
  var tigerStoreSalesRangeId = (id) => TIGER_STORE_SALES_RANGES.some((r) => r.id === id) ? id : "all";
  var tigerStoreRangeBounds = (range) => {
    const id = tigerStoreSalesRangeId(range);
    const today = todayISO();
    if (id === "week") {
      const wd = fieldsOf(today)?.weekday ?? 1;
      return { id, label: "This week", from: addDays(today, -((wd + 6) % 7)), to: today };
    }
    if (id === "month") return { id, label: "This month", from: `${today.slice(0, 7)}-01`, to: today };
    if (id === "last-month") {
      const lastPrev = addDays(`${today.slice(0, 7)}-01`, -1);
      return { id, label: "Last month", from: `${lastPrev.slice(0, 7)}-01`, to: lastPrev };
    }
    return { id: "all", label: "All time", from: "", to: "" };
  };
  var tigerStoreSalesSummary = (orders, range = "all") => {
    const bounds = tigerStoreRangeBounds(range);
    const list2 = (Array.isArray(orders) ? orders : []).filter((o) => {
      if (!o) return false;
      if (!bounds.from) return true;
      const day = isoDate(o.at);
      return Boolean(day) && day >= bounds.from && day <= bounds.to;
    });
    const byItem = /* @__PURE__ */ new Map();
    let units = 0;
    let cash = 0;
    let xp = 0;
    let toMail = 0;
    let mailed = 0;
    let returned = 0;
    list2.forEach((o) => {
      if (String(o.status || "") === "Returned") {
        returned += 1;
        return;
      }
      const qty = Math.max(1, Number(o.qty) || 1);
      const isXp = o.pay === "xp";
      const amount = Math.max(0, Number(o.amountDue) || 0) + Math.max(0, Number(o.creditUsed) || 0);
      const spentXp = Math.max(0, Number(o.xpSpent) || 0);
      units += qty;
      if (isXp) xp += spentXp;
      else cash = round2(cash + amount);
      if (String(o.status || "") === "Mailed") mailed += 1;
      else toMail += 1;
      const key = String(o.itemId || o.itemName || "item");
      const row = byItem.get(key) || { itemId: key, name: String(o.itemName || "Item"), units: 0, cash: 0, xp: 0 };
      row.units += qty;
      if (isXp) row.xp += spentXp;
      else row.cash = round2(row.cash + amount);
      byItem.set(key, row);
    });
    const top = [...byItem.values()].sort((a, b) => b.units - a.units || b.cash - a.cash || a.name.localeCompare(b.name)).slice(0, 5);
    return { orders: list2.length - returned, units, cash, xp: round2(xp), toMail, mailed, returned, top, range: bounds.id, rangeLabel: bounds.label, from: bounds.from, to: bounds.to };
  };
  /* Stock history for the office: units sold and units returned in each week
     (Monday to Sunday), counted from orders on file. Returned orders are left
     out of the sold count and their units count back in the week they came
     back. Reorder point = the office number when set, otherwise two weeks of
     average sales plus 3 in reserve. */
  var TS_STOCK_HISTORY_LENGTHS = [4, 8, 12];
  var tigerStoreHistoryWeeks = (data) => {
    const n = Number(data && data.stockHistoryWeeks);
    return TS_STOCK_HISTORY_LENGTHS.includes(n) ? n : 4;
  };
  var tigerStoreReorderPoint = (item, avg) => {
    const custom = Number(item && item.reorderPoint);
    if (Number.isFinite(custom) && custom >= 1) return { value: Math.round(custom), custom: true };
    return { value: Math.max(3, Math.ceil(avg * 2) + 3), custom: false };
  };
  var tigerStoreStockHistory = (items, orders, weeksCount = 4) => {
    const count = TS_STOCK_HISTORY_LENGTHS.includes(Number(weeksCount)) ? Number(weeksCount) : 4;
    const today = todayISO();
    const wd = fieldsOf(today)?.weekday ?? 1;
    const thisMon = addDays(today, -((wd + 6) % 7));
    const weeks = [];
    for (let k = 0; k < count; k += 1) {
      const from = addDays(thisMon, -7 * k);
      const to = addDays(from, 6);
      weeks.push({ k, from, to, label: k === 0 ? "This week" : k === 1 ? "Last week" : `${k} weeks ago`, short: k === 0 ? "This week" : k === 1 ? "Last week" : `${k} wk ago` });
    }
    const sales = /* @__PURE__ */ new Map();
    const returns = /* @__PURE__ */ new Map();
    (Array.isArray(orders) ? orders : []).forEach((o) => {
      if (!o) return;
      const id = String(o.itemId || "");
      const qty = Math.max(1, Number(o.qty) || 1);
      if (String(o.status || "") === "Returned") {
        const backDay = isoDate(o.returnedAt || o.at);
        const backAt = backDay ? weeks.findIndex((w) => backDay >= w.from && backDay <= w.to) : -1;
        if (backAt >= 0) {
          const brow = returns.get(id) || weeks.map(() => 0);
          brow[backAt] += qty;
          returns.set(id, brow);
        }
        return;
      }
      const day = isoDate(o.at);
      if (!day) return;
      const at = weeks.findIndex((w) => day >= w.from && day <= w.to);
      if (at < 0) return;
      const row = sales.get(id) || weeks.map(() => 0);
      row[at] += qty;
      sales.set(id, row);
    });
    const rows = (Array.isArray(items) ? items : []).filter((it) => it && it.id).map((item) => {
      const sold = sales.get(String(item.id)) || weeks.map(() => 0);
      const back = returns.get(String(item.id)) || weeks.map(() => 0);
      const total = sold.reduce((s, n) => s + n, 0);
      const returnedTotal = back.reduce((s, n) => s + n, 0);
      const avg = total / weeks.length;
      const stock = tigerStoreStock(item.stock);
      const rp = stock === null ? { value: null, custom: false } : tigerStoreReorderPoint(item, avg);
      const reorder = rp.value;
      const suggest = stock === null || reorder === null ? 0 : Math.max(1, Math.ceil(avg * 2) + reorder - stock);
      return { item, sold, back, total, returnedTotal, avg, stock, reorder, reorderCustom: rp.custom, suggest, active: item.active !== false };
    }).filter((r) => r.active || r.total > 0 || r.returnedTotal > 0).sort((a, b) => b.total - a.total || String(a.item.name || "").localeCompare(String(b.item.name || "")));
    const totals = weeks.map((_w, i) => rows.reduce((s, r) => s + r.sold[i], 0));
    const returnTotals = weeks.map((_w, i) => rows.reduce((s, r) => s + r.back[i], 0));
    return { today, weeks, rows, totals, returnTotals, grand: totals.reduce((s, n) => s + n, 0), returnedGrand: returnTotals.reduce((s, n) => s + n, 0) };
  };
  /* Restock order list: active items at or below their reorder point. The
     suggested order covers two weeks of average sales plus the reorder point,
     minus stock on hand. */
  var tigerStoreRestockList = (history) => (history && Array.isArray(history.rows) ? history.rows : []).filter((r) => r.active && r.reorder !== null && r.stock !== null && r.stock <= r.reorder).map((r) => ({ itemId: String(r.item.id), name: r.item.name || "Item", category: r.item.category || "Other", stock: r.stock, reorder: r.reorder, custom: r.reorderCustom, avg: r.avg, sold: r.total, qty: Math.max(1, r.suggest) })).sort((a, b) => a.stock - b.stock || b.qty - a.qty || a.name.localeCompare(b.name));
  /* Daily low-stock email to the office: one email per item at 3 or less in
     stock, sold-out items included. Each low item is emailed once a day on the
     first office page load, and on demand from the alert card or its own row. */
  var tigerStoreOfficeEmail = (s2 = get()) => {
    const me = tigerStoreMe(s2);
    const email = String(me.email || "").trim();
    if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) && !/@example\.(com|org|net)$/i.test(email)) return email;
    return typeof OWNER_EMAIL === "string" && OWNER_EMAIL ? OWNER_EMAIL : "office@tigerstriped.ca";
  };
  /* Back-in-stock notices: a partner or crew asks to be emailed about a
     sold-out item. When the office raises the stock count above zero, every
     waiting request gets one email and is cleared from the list. */
  var tigerStoreBackInStock = (s2 = get()) => {
    const data = tigerStoreData(s2);
    if (!Array.isArray(data.backInStock)) data.backInStock = [];
    return data.backInStock;
  };
  var tigerStoreBackInStockFor = (itemId, s2 = get()) => tigerStoreBackInStock(s2).filter((row) => row && String(row.itemId) === String(itemId || ""));
  var tigerStoreBackInStockMine = (itemId, s2 = get(), email = "") => {
    const who = String(email || tigerStoreMe(s2).email || "").toLowerCase();
    return Boolean(who) && tigerStoreBackInStock(s2).some((row) => String(row.itemId) === String(itemId || "") && String(row.email || "").toLowerCase() === who);
  };
  var tigerStoreBackInStockHtml = (item, spender = null) => {
    if (!item) return "";
    const st = tigerStoreStock(item.stock);
    if (st === null || st > 0) return "";
    const s2 = get();
    const me = tigerStoreMe(s2);
    const kind = spender ? String(spender.kind || "") : "";
    const canAsk = Boolean(spender) && (kind === "partner" || kind === "crew") && Boolean(me.email);
    const mine = canAsk && tigerStoreBackInStockMine(item.id, s2, me.email);
    const waiting = tigerStoreBackInStockFor(item.id, s2).length;
    return `<div class="ts-back-stock" data-back-item="${esc(item.id)}" data-back-waiting="${waiting}" data-back-mine="${mine ? "1" : "0"}">
      ${mine
        ? `<div class="tiny ts-back-on">${icon("mail")}Back-in-stock notice on \xB7 we will email <b>${esc(me.email)}</b></div><button class="btn xs ghost" type="button" data-action="tiger-store-notify-restock-off" data-id="${esc(item.id)}">${icon("x")}Remove notice</button>`
        : canAsk
          ? `<button class="btn xs primary" type="button" data-action="tiger-store-notify-restock" data-id="${esc(item.id)}">${icon("mail")}Email me when back in stock</button>`
          : ""}
      ${waiting ? `<div class="tiny dim">${numFmt(waiting)} ${waiting === 1 ? "person is" : "people are"} waiting for a back-in-stock email</div>` : ""}
    </div>`;
  };
  var tigerStoreBackInStockMail = (row, item) => {
    const st = tigerStoreStock(item.stock);
    const price = tigerStoreCash(item.price);
    const xp = tigerStoreXp(item.xp);
    const out = [
      `Hello ${row.name || "there"},`,
      "",
      `Tiger Striped Store back-in-stock notice for ${fmtDate(todayISO())}.`,
      `${item.name} (${item.category || "Other"}) is back in stock with ${st === null ? "new stock" : `${numFmt(st)} on the shelf`}.`,
      ""
    ];
    if (price) out.push(`Dollar price: ${money(price)}`);
    if (xp) out.push(`XP price: ${numFmt(xp)} XP`);
    out.push("", "Order it here:", `${location.origin}/#/tiger-store`, "", "You asked for this notice on the store page. Ask the office if you no longer want these emails.", "Tiger Striped");
    return { to: String(row.email || "").trim(), subject: `Tiger Striped Store - ${item.name} is back in stock`, text: out.join("\n") };
  };
  var tigerStoreNotifyBackInStock = async (item, s2 = get()) => {
    const st = item ? tigerStoreStock(item.stock) : null;
    const rows = item ? tigerStoreBackInStockFor(item.id, s2) : [];
    if (!item || !rows.length || st === null || st <= 0) return { sent: 0, failed: 0, waiting: rows.length };
    const data = tigerStoreData(s2);
    let sent = 0;
    let failed = 0;
    const keep = [];
    for (const row of rows) {
      const mail = tigerStoreBackInStockMail(row, item);
      const out = await deliverEmail({ to: mail.to, subject: mail.subject, text: mail.text });
      if (out.ok) sent += 1;
      else {
        failed += 1;
        keep.push({ ...row, lastError: String(out.reason || "not sent"), lastTryAt: (/* @__PURE__ */ new Date()).toISOString() });
      }
    }
    data.backInStock = tigerStoreBackInStock(s2).filter((r) => String(r.itemId) !== String(item.id)).concat(keep);
    if (sent) addAudit({ action: "Back-in-stock emails sent", subject: item.id, outcome: `${item.name} \xB7 ${sent} email${sent === 1 ? "" : "s"}` });
    save();
    return { sent, failed, waiting: keep.length };
  };
  /* Low-stock summary: one email that lists every low or sold-out item. */
  var tigerStoreLowStockSummaryMail = (s2 = get()) => {
    const data = tigerStoreData(s2);
    const list2 = tigerStoreLowStock(data.items);
    const to = tigerStoreOfficeEmail(s2);
    const subject = `Tiger Striped Store low-stock summary - ${list2.length} item${list2.length === 1 ? "" : "s"}`;
    const hist = tigerStoreStockHistory(data.items, data.orders, tigerStoreHistoryWeeks(data));
    const restock = new Map(tigerStoreRestockList(hist).map((r) => [String(r.itemId), r]));
    const out = ["Hello,", "", `Tiger Striped Store low-stock summary for ${fmtDate(todayISO())}.`, list2.length ? `${list2.length} item${list2.length === 1 ? " is" : "s are"} at or below the low-stock level:` : "Every counted item has more stock than its low-stock level.", ""];
    list2.forEach((item) => {
      const st = tigerStoreStock(item.stock);
      const price = tigerStoreCash(item.price);
      const xp = tigerStoreXp(item.xp);
      const r = restock.get(String(item.id));
      const waiting = tigerStoreBackInStockFor(item.id, s2).length;
      const bits = [`${item.name} (${item.category || "Other"})`, st <= 0 ? "SOLD OUT" : `${numFmt(st)} left`, `low level ${numFmt(tigerStoreLowLevel(item))}`];
      if (price) bits.push(money(price));
      if (xp) bits.push(`${numFmt(xp)} XP`);
      if (r) bits.push(`reorder at ${numFmt(r.reorder)}${r.custom ? " (set by office)" : ""}`, `order ${numFmt(r.qty)}`);
      if (waiting) bits.push(`${numFmt(waiting)} waiting for back-in-stock email`);
      out.push(`- ${bits.join(" \xB7 ")}`);
    });
    out.push("", "Each item is low when its stock is at or below its low-stock level (3 unless the office set another level). Open the store:", `${location.origin}/#/tiger-store`, "", "Tiger Striped", "This summary lists every low or sold-out item in one email.");
    return { list: list2, to, subject, text: out.join("\n") };
  };
  /* Store sales by customer: orders grouped by buyer account for the chosen
     sales date range. Returned orders stay with the customer but count only in
     the Returned column, like the sales summary. */
  var tigerStoreSalesByCustomer = (orders, range = "all") => {
    const bounds = tigerStoreRangeBounds(range);
    const list2 = (Array.isArray(orders) ? orders : []).filter((o) => {
      if (!o) return false;
      if (!bounds.from) return true;
      const day = isoDate(o.at);
      return Boolean(day) && day >= bounds.from && day <= bounds.to;
    });
    const map = /* @__PURE__ */ new Map();
    let returned = 0;
    list2.forEach((o) => {
      const email = String(o.buyerEmail || "").trim().toLowerCase();
      const name = String(o.buyerName || o.shipTo && o.shipTo.name || email || "Unknown buyer").trim();
      const key = email || `name:${name.toLowerCase()}`;
      const row = map.get(key) || { key, name, email, role: String(o.buyerRole || o.buyerKind || ""), orders: 0, units: 0, cash: 0, xp: 0, returned: 0 };
      if (!row.role) row.role = String(o.buyerRole || o.buyerKind || "");
      if (String(o.status || "") === "Returned") {
        row.returned += 1;
        returned += 1;
        map.set(key, row);
        return;
      }
      row.orders += 1;
      row.units += Math.max(1, Number(o.qty) || 1);
      if (o.pay === "xp") row.xp += Math.max(0, Number(o.xpSpent) || 0);
      else row.cash = round2(row.cash + Math.max(0, Number(o.amountDue) || 0) + Math.max(0, Number(o.creditUsed) || 0));
      map.set(key, row);
    });
    const rows = [...map.values()].sort((a, b) => b.cash - a.cash || b.units - a.units || b.orders - a.orders || a.name.localeCompare(b.name)).slice(0, 80);
    return { rows, returned, range: bounds.id, rangeLabel: bounds.label, from: bounds.from, to: bounds.to };
  };
  var tigerStoreLowStockItemMail = (item, s2 = get(), today = todayISO()) => {
    const st = tigerStoreStock(item.stock);
    const soldOut = st !== null && st <= 0;
    const to = tigerStoreOfficeEmail(s2);
    const price = tigerStoreCash(item.price);
    const xp = tigerStoreXp(item.xp);
    const subject = `Tiger Striped Store - ${item.name}: ${soldOut ? "SOLD OUT" : `${st} left`}`;
    const out = [
      "Hello,",
      "",
      `Tiger Striped Store stock check for ${fmtDate(today)}.`,
      `${item.name} (${item.category || "Other"}) is ${soldOut ? "sold out" : `down to ${st} in stock`}.`,
      ""
    ];
    if (price) out.push(`Dollar price: ${money(price)}`);
    if (xp) out.push(`XP price: ${numFmt(xp)} XP`);
    if (Number(item.reorderPoint) >= 1) out.push(`Reorder point set by the office: ${numFmt(item.reorderPoint)}`);
    const lowLevel = tigerStoreLowLevel(item);
    out.push(`Low-stock level: ${numFmt(lowLevel)}`);
    out.push("", `Low stock is at or below this item's low-stock level (${numFmt(lowLevel)}). Restock this item in the store:`, `${location.origin}/#/tiger-store`, "", "Tiger Striped", "This email goes to the office once a day for each low or sold-out item.");
    return { item, today, soldOut, to, subject, text: out.join("\n") };
  };
  var tigerStoreLowStockMails = (s2 = get(), { onlyNew = false } = {}) => {
    const today = todayISO();
    return tigerStoreLowStock(tigerStoreData(s2).items).map((item) => tigerStoreLowStockItemMail(item, s2, today)).filter((m) => !onlyNew || String(m.item.lowStockEmailDay || "") !== today);
  };
  var tigerStoreSendLowStockMail = async (item, { quiet = false } = {}) => {
    if (!item) return { ok: false, reason: "nothing" };
    const mail = tigerStoreLowStockItemMail(item, get());
    const out = await deliverEmail({ to: mail.to, subject: mail.subject, text: mail.text });
    const at = (/* @__PURE__ */ new Date()).toISOString();
    const live = tigerStoreItemById(item.id, get()) || item;
    const tstore = tigerStoreData(get());
    if (out.ok) {
      live.lowStockEmailAt = at;
      live.lowStockEmailDay = mail.today;
      live.lowStockEmailTo = mail.to;
      live.lowStockEmailId = String(out.id || "");
      live.lowStockEmailError = "";
      tstore.lowStockEmailAt = at;
      tstore.lowStockEmailDay = mail.today;
      tstore.lowStockEmailTo = mail.to;
      tstore.lowStockEmailId = String(out.id || "");
      tstore.lowStockEmailError = "";
    } else {
      live.lowStockEmailError = String(out.reason || "not sent");
      tstore.lowStockEmailError = String(out.reason || "not sent");
    }
    save();
    if (!quiet) {
      toast(out.ok ? "Low-stock email sent" : "Low-stock email not sent", out.ok ? `${mail.item.name} \xB7 ${mail.soldOut ? "sold out" : `${tigerStoreStock(mail.item.stock)} left`} \xB7 sent to ${mail.to}` : `Email: ${out.reason}. Add the office mailbox (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS) or RESEND_API_KEY on the server.`, out.ok ? "ok" : "warn");
    }
    return out;
  };
  var tigerStoreSendLowStockEmail = async ({ quiet = false, onlyNew = false } = {}) => {
    const mails = tigerStoreLowStockMails(get(), { onlyNew });
    if (!mails.length) {
      if (!quiet) toast("No low-stock email to send", onlyNew ? "Every low-stock item was already emailed today." : "Nothing to email. An item is listed when its stock count is at or below its low-stock level.", "info");
      return { ok: false, reason: "nothing", sent: 0, failed: 0 };
    }
    let sent = 0;
    let failed = 0;
    for (const mail of mails) {
      const out = await tigerStoreSendLowStockMail(mail.item, { quiet: true });
      if (out.ok) sent += 1;
      else failed += 1;
    }
    const tstore = tigerStoreData(get());
    tstore.lowStockEmailCount = sent;
    tstore.lowStockEmailTo = mails[0].to;
    if (sent) {
      tstore.lowStockEmailDay = todayISO();
      tstore.lowStockEmailError = "";
    }
    save();
    if (!quiet) {
      toast(sent ? "Low-stock emails sent" : "Low-stock email not sent", sent ? `${sent} item${sent === 1 ? "" : "s"} emailed one at a time to ${mails[0].to}${failed ? ` \xB7 ${failed} failed` : ""}` : "Check the email setup and try again.", sent ? "ok" : "warn");
    }
    return { ok: sent > 0, sent, failed };
  };
  var tigerStoreAutoLowStockEmail = async () => {
    const s2 = get();
    if (s2.role !== "admin" || s2.auth?.signedOut) return false;
    if (String(tigerStoreData(s2).lowStockEmailDay || "") === todayISO()) return false;
    if (!tigerStoreLowStock(tigerStoreData(s2).items).length) return false;
    const out = await tigerStoreSendLowStockEmail({ quiet: true, onlyNew: true });
    if (out.ok) {
      try {
        window.dispatchEvent(new HashChangeEvent("hashchange"));
      } catch {
      }
    }
    return Boolean(out.ok);
  };
  var tigerStoreRestockMail = (s2 = get(), history = null) => {
    const data = tigerStoreData(s2);
    const hist = history || tigerStoreStockHistory(data.items, data.orders, tigerStoreHistoryWeeks(data));
    const list = tigerStoreRestockList(hist);
    const to = tigerStoreOfficeEmail(s2);
    const subject = `Tiger Striped Store restock order list - ${list.length} item${list.length === 1 ? "" : "s"}`;
    const out = ["Hello,", "", `Tiger Striped Store restock order list for ${fmtDate(todayISO())}.`, `${list.length} item${list.length === 1 ? " is" : "s are"} at or below the reorder point.`, ""];
    list.forEach((r) => {
      out.push(`- ${r.name} (${r.category}) \xB7 ${r.stock} in stock \xB7 reorder at ${r.reorder}${r.custom ? " (set by office)" : ""} \xB7 avg ${r.avg.toFixed(1)}/week \xB7 order ${r.qty}`);
    });
    out.push("", `Stock history length: last ${hist.weeks.length} weeks.`, "Open the store:", `${location.origin}/#/tiger-store`, "", "Tiger Striped");
    return { list, to, subject, text: out.join("\n"), history: hist };
  };
  /* Typing in the store search box filters the cards already on the page, so
     the typing cursor stays in the box. Category and sort changes re-render. */
  var tigerStoreApplyFilterDom = () => {
    const tools = document.getElementById("tiger-store-tools");
    if (!tools) return;
    const ui = tsStoreUi;
    const words = tsStoreSearchWords(ui.q);
    const total = Math.max(0, Number(tools.dataset.total) || 0);
    let shown = 0;
    document.querySelectorAll("[data-store-cat] [data-store-item]").forEach((card) => {
      const hay = String(card.dataset.search || "").toLowerCase();
      const match = words.every((w) => hay.includes(w));
      card.hidden = !match;
      if (match) shown += 1;
    });
    document.querySelectorAll("[data-store-cat]").forEach((sec) => {
      const all = [...sec.querySelectorAll("[data-store-item]")];
      const vis = all.filter((c) => !c.hidden).length;
      sec.hidden = vis === 0;
      const count = sec.querySelector(".ts-cat-count");
      if (count) count.textContent = `${vis} item${vis === 1 ? "" : "s"} \xB7 delivered by mail`;
    });
    tools.dataset.q = ui.q;
    tools.dataset.shown = String(shown);
    const countEl = document.getElementById("ts-store-count");
    if (countEl) {
      countEl.dataset.shown = String(shown);
      countEl.textContent = `${shown} of ${total} item${total === 1 ? "" : "s"} shown${ui.q ? ` for \u201C${ui.q}\u201D` : ""}${ui.cat !== "All" ? ` in ${ui.cat}` : ""}`;
    }
    const empty = document.getElementById("ts-store-empty");
    if (empty) empty.hidden = shown !== 0;
    const clear = document.getElementById("ts-store-clear");
    if (clear) clear.hidden = !(ui.q || ui.cat !== "All" || ui.sort !== "featured");
  };
  var tigerStoreData = (s2 = get()) => {
    if (!s2.tigerStore || typeof s2.tigerStore !== "object") s2.tigerStore = {};
    if (!Array.isArray(s2.tigerStore.items)) s2.tigerStore.items = tigerStoreSeedItems();
    else {
      /* A newer build can add devices or items to the catalogue after a store
         was first saved. Any seed item missing from the saved list joins it,
         without touching items the office edited or turned off. Saved Quarter
         devices from an older build receive their extra gallery photos once,
         marked by gallerySeed so photos the office removes later stay removed. */
      const savedById = new Map(s2.tigerStore.items.filter((item) => item).map((item) => [String(item.id || ""), item]));
      tigerStoreSeedItems().forEach((seed) => {
        if (!seed) return;
        const have = savedById.get(String(seed.id || ""));
        if (!have) {
          s2.tigerStore.items.push(seed);
          return;
        }
        if (!Array.isArray(seed.photos) || !seed.photos.length) return;
        const seedVer = Number(seed.gallerySeed) || 1;
        const haveVer = Number(have.gallerySeed) || 0;
        if (haveVer >= seedVer) return;
        if (!Array.isArray(have.photos) || !have.photos.length) have.photos = seed.photos.slice();
        else if (haveVer === 1) {
          /* Gallery seed version 2 adds one new photo per device. Photos the
             office removed earlier stay removed; only the new photo joins. */
          const added = seed.photos[seed.photos.length - 1];
          if (added && !have.photos.includes(added) && have.photos.length < 4) have.photos.push(added);
        }
        have.gallerySeed = seedVer;
      });
    }
    if (!Array.isArray(s2.tigerStore.orders)) s2.tigerStore.orders = [];
    if (!s2.tigerStore.carts || typeof s2.tigerStore.carts !== "object") s2.tigerStore.carts = {};
    return s2.tigerStore;
  };
  var tigerStoreItems = (s2 = get()) => tigerStoreData(s2).items;
  var tigerStoreItemById = (id, s2 = get()) => tigerStoreItems(s2).find((item) => item && String(item.id) === String(id || "")) || null;
  var tigerStoreSizeOptions = (item, gender) => {
    const groups = item && item.sizeGroups && typeof item.sizeGroups === "object" ? item.sizeGroups : {};
    const picked = Array.isArray(groups[gender]) && groups[gender].length ? groups[gender] : groups.Male || groups.Female || [];
    const sizes = picked.map((s) => String(s || "").trim()).filter(Boolean);
    return sizes.length ? sizes : ["One size"];
  };
  var tigerStoreGenders = (item) => {
    const groups = item && item.sizeGroups && typeof item.sizeGroups === "object" ? item.sizeGroups : {};
    const list = ["Male", "Female"].filter((g) => Array.isArray(groups[g]) && groups[g].length);
    return list.length ? list : ["Male", "Female"];
  };
  var tigerStoreMe = (s2) => {
    const who = typeof currentPersona === "function" ? currentPersona() : {};
    /* A signed-in customer is keyed by the customer session email, not by a
       leftover staff email on the device. */
    const raw = s2.role === "customer"
      ? s2.customerSession || s2.remote?.email || s2.auth?.email
      : s2.auth?.email || s2.remote?.email || s2.staffSession || s2.profile?.email;
    const email = String(raw || who.email || "").toLowerCase();
    return { email, name: String(who.name || s2.profile?.name || s2.auth?.name || "Portal user").trim(), role: s2.role };
  };
  var tigerStoreCartKey = (s2) => tigerStoreMe(s2).email || "local";
  var tigerStoreCartLines = (s2 = get()) => {
    const data = tigerStoreData(s2);
    const key = tigerStoreCartKey(s2);
    if (!Array.isArray(data.carts[key])) data.carts[key] = [];
    return data.carts[key];
  };
  var tsLineKey = (itemId, gender, size, pay) => [itemId, gender, size, pay].join("|");
  var tsLineQty = (line) => Math.max(1, Math.min(20, Math.round(Number(line && line.qty) || 1)));
  var tigerStorePriceHtml = (item) => {
    const cash = tigerStoreCash(item.price);
    const xp = tigerStoreXp(item.xp);
    const cashText = cash ? money(cash) : `<span class="dim">$ not set</span>`;
    const xpText = xp ? `${numFmt(xp)} XP` : `<span class="dim">XP not set</span>`;
    return `<div class="ts-store-price"><b>${cashText}</b><span class="ts-store-or">or</span><b class="ts-store-xp-price">${xpText}</b></div>`;
  };
  var tigerStoreProductPath = (itemOrId) => `#/product/${encodeURIComponent(String(itemOrId && typeof itemOrId === "object" ? itemOrId.id : itemOrId) || "")}`;
  /* Photos, specs and gallery helpers shared by the product page and the edit
     form. A photo is a data picture saved on the device or a seeded store photo.
     Up to four extra photos sit behind the cover photo. */
  var tsStorePhotoOk = (raw) => {
    const s = String(raw || "").trim();
    if (!s) return "";
    return /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(s) || /^\/api\/photo\/[\w.-]+$/.test(s) || /^(\.\/|\/)photos\/store-[\w-]+\.(jpg|png|webp)$/i.test(s) ? s.slice(0, 1200000) : "";
  };
  var tsItemSpecs = (item) => {
    const raw = item && item.specs;
    const list = Array.isArray(raw) ? raw : String(raw || "").split(/\r?\n/);
    return list.map((line) => String(line || "").trim().slice(0, 140)).filter(Boolean).slice(0, 20);
  };
  var tsItemPhotos = (item) => {
    const raw = item && item.photos;
    return (Array.isArray(raw) ? raw : []).map(tsStorePhotoOk).filter(Boolean).slice(0, 4);
  };
  /* The photo picked on the current product page, remembered by item id so a
     redraw in the background keeps the same picture showing. */
  var tsProductPhotoPick = { id: "", index: 0 };
  window.addEventListener("hashchange", () => { tsProductPhotoPick = { id: "", index: 0 }; });
  var tsItemGallery = (item) => {
    const list = [];
    [item && item.photo ? String(item.photo) : "", ...tsItemPhotos(item)].forEach((src) => {
      if (src && !list.includes(src)) list.push(src);
    });
    return list;
  };
  var tsItemExtraPhotosPreviewHtml = (list) => {
    const rows = (Array.isArray(list) ? list : []).filter(Boolean);
    if (!rows.length) return `<span class="tiny dim">No extra photos yet.</span>`;
    return `<div class="ts-item-photos-preview">${rows.map((src, i) => `<div class="ts-item-extra-photo"><img src="${esc(src)}" alt="Extra photo ${i + 1}" loading="lazy" decoding="async"><button type="button" data-action="tiger-store-item-extra-photo-remove" data-id="${i}">Remove</button></div>`).join("")}</div>`;
  };
  var tsItemFormExtraPhotos = () => {
    const hid = document.getElementById("ts-item-photos-data");
    let list = [];
    try {
      list = JSON.parse(hid && hid.value || "[]");
    } catch (err) {
      list = [];
    }
    return (Array.isArray(list) ? list : []).map(tsStorePhotoOk).filter(Boolean).slice(0, 4);
  };
  var tigerStorePaintExtraPhotos = (list) => {
    const clean = (Array.isArray(list) ? list : []).map(tsStorePhotoOk).filter(Boolean).slice(0, 4);
    const hid = document.getElementById("ts-item-photos-data");
    if (hid) hid.value = JSON.stringify(clean);
    const prev = document.getElementById("ts-item-photos-preview");
    if (prev) prev.innerHTML = tsItemExtraPhotosPreviewHtml(clean);
  };
  var tigerStoreMediaHtml = (item) => {
    if (!item || !item.photo) return "";
    const galleryCount = tsItemGallery(item).length;
    return `<div class="ts-store-media">
      <a class="ts-store-photo-link" href="${tigerStoreProductPath(item)}" title="View product details" aria-label="View product details: ${esc(item.name || "Tiger Striped item")}">
        <img class="ts-store-photo" src="${esc(item.photo)}" alt="${esc(item.name || "Tiger Striped item")}" loading="lazy" decoding="async">
      </a>
      ${galleryCount > 1 ? `<span class="ts-store-gallery-badge" aria-hidden="true">${galleryCount} photos</span>` : ""}
      <button class="ts-photo-zoom-pill" type="button" data-action="tiger-store-photo-open" data-id="${esc(item.id)}" title="Zoom photo" aria-label="Zoom photo: ${esc(item.name || "Tiger Striped item")}">${icon("search")}Zoom</button>
    </div>`;
  };
  var tigerStoreStockHtml = (item) => {
    const stock = tigerStoreStock(item.stock);
    if (stock === null) return `<div class="tiny dim ts-store-stock" data-stock="">Stock not counted</div>`;
    if (stock <= 0) return `<div class="tiny ts-store-stock" data-stock="0">${badge("Sold out", "muted")}</div>`;
    return `<div class="tiny ts-store-stock" data-stock="${stock}">${stock <= 3 ? badge(`Only ${stock} left`, "warn") : badge(`${numFmt(stock)} in stock`, "ok")}</div>`;
  };
  /* ---------- Gift cards and Tiger Striped Store credit ---------- */
  var TS_GIFT_AMOUNTS = [10, 25, 35, 50, 100, 500, 1000];
  var tsCartUseCredit = true;
  var tsCartSuperUpgrade = false;
  var tsGiftAmountFromItem = (itemId) => {
    const m = /^ts-gift-card-(\d+)$/.exec(String(itemId || ""));
    const amount = m ? Number(m[1]) : 0;
    return TS_GIFT_AMOUNTS.includes(amount) ? amount : 0;
  };
  var tsGiftRandomBlock = (len = 4) => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const bytes = new Uint8Array(len);
    try {
      if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(bytes);
      else for (let i = 0; i < len; i += 1) bytes[i] = Math.floor(Math.random() * 256);
    } catch (err) {
      for (let i = 0; i < len; i += 1) bytes[i] = Math.floor(Math.random() * 256);
    }
    let out = "";
    for (let i = 0; i < len; i += 1) out += chars[bytes[i] % chars.length];
    return out;
  };
  var tsGiftNewId = () => `TSG-${tsGiftRandomBlock()}-${tsGiftRandomBlock()}-${tsGiftRandomBlock()}`;
  var tsGiftClaimUrl = (id) => `${location.origin}${location.pathname}#/gift-card/${encodeURIComponent(String(id || ""))}`;
  var tsGiftCards = (s2 = get()) => {
    const data = tigerStoreData(s2);
    if (!Array.isArray(data.giftCards)) data.giftCards = [];
    return data.giftCards;
  };
  var tsGiftFind = (id, s2 = get()) => tsGiftCards(s2).find((g) => g && String(g.id) === String(id || ""));
  var tsQrPngBase64 = (text) => {
    try {
      const m = typeof qrMatrix === "function" ? qrMatrix(text) : null;
      if (!m) return "";
      const quiet = 4;
      const cell = Math.max(4, Math.floor(480 / (m.size + quiet * 2)));
      const total = (m.size + quiet * 2) * cell;
      const canvas = document.createElement("canvas");
      canvas.width = total;
      canvas.height = total;
      const ctx = canvas.getContext("2d");
      if (!ctx) return "";
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, total, total);
      ctx.fillStyle = "#000000";
      for (let row = 0; row < m.size; row += 1) {
        for (let col = 0; col < m.size; col += 1) {
          if (m.dark(row, col)) ctx.fillRect((col + quiet) * cell, (row + quiet) * cell, cell, cell);
        }
      }
      const url = canvas.toDataURL("image/png");
      return String(url).startsWith("data:image/png;base64,") ? url.slice(22) : "";
    } catch (err) {
      return "";
    }
  };
  var tigerStoreCreditRows = (s2 = get()) => {
    const data = tigerStoreData(s2);
    if (!Array.isArray(data.credits)) data.credits = [];
    return data.credits;
  };
  var tigerStoreCreditLedger = (s2 = get()) => {
    const data = tigerStoreData(s2);
    if (!Array.isArray(data.creditLedger)) data.creditLedger = [];
    return data.creditLedger;
  };
  var tigerStoreCreditFor = (s2, email, create = false) => {
    const mail = String(email || "").trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) return null;
    const rows = tigerStoreCreditRows(s2);
    let row = rows.find((r) => r && String(r.email || "").toLowerCase() === mail) || null;
    if (!row && create) {
      const now = (/* @__PURE__ */ new Date()).toISOString();
      row = { id: uid("TSC"), email: mail, name: "", balance: 0, totalAdded: 0, totalSpent: 0, createdAt: now, updatedAt: now };
      rows.push(row);
    }
    return row;
  };
  var tigerStoreCreditBalance = (s2, email) => {
    const row = tigerStoreCreditFor(s2, email, false);
    return row ? round2(Math.max(0, Number(row.balance) || 0)) : 0;
  };
  var tigerStoreCreditMove = (s2, email, delta, meta = {}) => {
    const amt = round2(Number(delta) || 0);
    if (!Number.isFinite(amt) || amt === 0) return { ok: false, error: "Enter a dollar amount greater than zero." };
    const row = tigerStoreCreditFor(s2, email, true);
    if (!row) return { ok: false, error: "Enter a valid account email address." };
    const next = round2((Number(row.balance) || 0) + amt);
    if (next < 0) return { ok: false, error: `That account has ${money(row.balance)} credit. You cannot take away more than that.` };
    if (next > 100000) return { ok: false, error: "Credit on one account is capped at $100,000." };
    const at = String(meta.at || (/* @__PURE__ */ new Date()).toISOString());
    row.balance = next;
    if (amt > 0) row.totalAdded = round2((Number(row.totalAdded) || 0) + amt);
    else row.totalSpent = round2((Number(row.totalSpent) || 0) + Math.abs(amt));
    if (meta.name && !row.name) row.name = String(meta.name).slice(0, 80);
    row.updatedAt = at;
    const ledger = tigerStoreCreditLedger(s2);
    const entry = {
      id: uid("TCL"),
      at,
      email: row.email,
      kind: String(meta.kind || (amt > 0 ? "admin-add" : "admin-remove")).slice(0, 30),
      amount: amt,
      balanceAfter: next,
      giftCardId: String(meta.giftCardId || ""),
      orderId: String(meta.orderId || ""),
      note: String(meta.note || "").slice(0, 200),
      by: String(meta.by || "").slice(0, 120)
    };
    ledger.push(entry);
    if (ledger.length > 1000) ledger.splice(0, ledger.length - 1000);
    return { ok: true, balance: next, row, entry };
  };
  var tigerStoreCreditUndo = (s2, moved) => {
    if (!moved || !moved.ok || !moved.row || !moved.entry) return;
    const amt = round2(Number(moved.entry.amount) || 0);
    moved.row.balance = round2((Number(moved.row.balance) || 0) - amt);
    if (amt > 0) moved.row.totalAdded = round2(Math.max(0, (Number(moved.row.totalAdded) || 0) - amt));
    else moved.row.totalSpent = round2(Math.max(0, (Number(moved.row.totalSpent) || 0) - Math.abs(amt)));
    moved.row.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    const ledger = tigerStoreCreditLedger(s2);
    const idx = ledger.findIndex((e) => e && e.id === moved.entry.id);
    if (idx >= 0) ledger.splice(idx, 1);
  };
  var tsGiftIsPaid = (gift) => Boolean(gift && (gift.paymentStatus === "Paid" || gift.paidAt));
  var tsGiftStatusBadge = (gift) => {
    if (gift && gift.status === "claimed") return badge("Credit added", "ok");
    return badge("Waiting for scan", "warn") + (gift && gift.paymentStatus && !tsGiftIsPaid(gift) ? ` ${badge("Payment pending", "warn")}` : "");
  };
  var tsCreditKindLabel = (kind) => kind === "gift-card" ? "Gift card scanned" : kind === "store-purchase" ? "Store purchase" : kind === "order-refund" ? "Returned order credit" : kind === "premium-membership" ? "Tiger Premium membership" : kind === "admin-remove" ? "Admin took away" : kind === "admin-add" ? "Admin added" : kind === "order-rollback" ? "Order rollback" : String(kind || "Credit");
  var tigerStoreGiftCardsHtml = (s2 = get()) => {
    const tiles = TS_GIFT_AMOUNTS.map((a) => `<button class="ts-gc-tile" type="button" data-action="gift-card-open" data-id="ts-gift-card-${a}" data-gift-amount="${a}" id="ts-gift-buy-${a}"><span class="ts-gc-value">${money(a).replace(".00", "")}</span><span class="tiny">Buy gift card</span></button>`).join("");
    return `<div class="card mb18 ts-gift-cards" id="tiger-store-gift-cards" data-gift-amounts="${TS_GIFT_AMOUNTS.join(",")}">
      <div class="card-head"><h3>${icon("card")}Gift cards</h3><div class="right flex gap8 wrap">${badge("Emailed QR code", "viking")}${badge("$10 to $1,000", "tiger")}</div></div>
      <div class="small muted">Buy a gift card for someone. We email a QR code to the address you enter. Another signed-in device scans the QR code from that email and the full amount goes onto that account's Tiger Striped Store credit. Credit buys goods at checkout.</div>
      <div class="ts-gc-grid" id="ts-gift-amounts">${tiles}</div>
      <div class="tiny dim mt8">Gift card amounts: $10, $25, $35, $50, $100, $500 and $1,000. Each QR code works once.</div>
    </div>`;
  };
  var tigerStoreAccountCreditHtml = (s2 = get()) => {
    const me = tigerStoreMe(s2);
    const balance = tigerStoreCreditBalance(s2, me.email);
    const mineSent = tsGiftCards(s2).filter((g) => g && String(g.buyerEmail || "").toLowerCase() === me.email).slice().reverse().slice(0, 5);
    const myLedger = tigerStoreCreditLedger(s2).filter((e) => e && e.email === me.email).slice(-5).reverse();
    return `<div class="card mb18 ts-store-credit" id="tiger-store-credit" data-credit-email="${esc(me.email)}" data-credit-balance="${balance}" data-credit-kind="account">
      <div class="card-head"><h3>${icon("star")}Your Tiger Striped Store credit</h3><div class="right flex gap8 wrap">${badge(me.email || "No account email", "muted")}${badge(`${money(balance)} credit`, balance > 0 ? "ok" : "tiger")}</div></div>
      <div class="ts-credit-amount"><span class="tiny dim">Credit available to spend on goods</span><b id="ts-credit-balance">${money(balance)}</b></div>
      <div class="small muted">This credit belongs to <b>${esc(me.email || "your account")}</b>. Use it at checkout on dollar orders. You and the administrator can see this amount.</div>
      ${myLedger.length ? `<div class="ts-credit-history mt10" id="ts-credit-history">${myLedger.map((e) => `<div class="ts-credit-row" data-credit-entry="${esc(e.id || "")}"><span>${esc(tsCreditKindLabel(e.kind))}${e.note ? ` \xB7 ${esc(e.note)}` : ""}</span><b class="${e.amount >= 0 ? "ok" : "minus"}">${e.amount >= 0 ? "+" : "\u2212"}${money(Math.abs(e.amount))}</b><span class="tiny dim">${esc(fmtDate(String(e.at || "").slice(0, 10), true))}</span></div>`).join("")}</div>` : ""}
      ${mineSent.length ? `<div class="mt10" id="ts-my-gift-cards"><div class="tiny dim"><b>Gift cards you bought</b></div>${mineSent.map((g) => `<div class="ts-credit-row" data-my-gift-card="${esc(g.id || "")}" data-gift-status="${esc(g.status || "pending")}"><span>${money(g.amount)} gift card for ${esc(g.recipientEmail || "")}</span><b>${tsGiftStatusBadge(g)}</b><span class="tiny dim">${g.status === "claimed" ? `Added to ${esc(g.claimedByEmail || "")}` : !tsGiftIsPaid(g) ? "Awaiting payment confirmation" : "QR emailed \xB7 waiting for scan"}</span></div>`).join("")}</div>` : ""}
    </div>`;
  };
  var tigerStoreAdminCreditsHtml = (s2 = get()) => {
    const rows = tigerStoreCreditRows(s2).slice().sort((a, b) => (Number(b.balance) || 0) - (Number(a.balance) || 0) || String(a.email || "").localeCompare(String(b.email || "")));
    const total = round2(rows.reduce((sum, r) => sum + Math.max(0, Number(r.balance) || 0), 0));
    const cards = tsGiftCards(s2).slice().reverse();
    return `<div class="card mt18 ts-admin-credits" id="tiger-store-credits" data-credit-accounts="${rows.length}" data-credit-total="${total}">
      <div class="card-head"><h3>${icon("card")}Store credits \xB7 administrator</h3><div class="right flex gap8 wrap">${badge(`${money(total)} outstanding`, "tiger")}<button class="btn xs primary" type="button" data-action="tiger-store-credit-open-add" id="ts-credit-add-btn">${icon("plus")}Add credit</button></div></div>
      <div class="small muted">Every account's Tiger Striped Store credit. Credit comes from scanned gift cards or from the administrator. Add credit or take away credit here; the account owner sees the same balance in the store.</div>
      ${rows.length ? `<div class="tbl-wrap mt10"><table class="tbl compact" id="ts-admin-credit-table"><thead><tr><th>Account</th><th class="r">Credit balance</th><th class="r">Added</th><th class="r">Used</th><th class="right">Change credit</th></tr></thead><tbody>
        ${rows.map((r) => `<tr data-credit-account="${esc(r.email)}" data-credit-balance="${round2(Number(r.balance) || 0)}"><td class="small"><b>${esc(r.name || "Store account")}</b><div class="tiny dim">${esc(r.email)}</div></td><td class="r num"><b>${money(r.balance)}</b></td><td class="r num">${money(r.totalAdded || 0)}</td><td class="r num">${money(r.totalSpent || 0)}</td><td class="right"><div class="btn-row" style="justify-content:flex-end"><button class="btn xs ghost" type="button" data-action="tiger-store-credit-open-add" data-id="${esc(r.email)}">${icon("plus")}Add</button><button class="btn xs ghost" type="button" data-action="tiger-store-credit-open-remove" data-id="${esc(r.email)}">${icon("minus")}Take away</button></div></td></tr>`).join("")}
      </tbody></table></div>` : `<div class="small muted mt10" id="ts-credits-empty">No store credit yet. Press Add credit to put credit on an account. A gift card shows here after a signed-in device scans the emailed QR code.</div>`}
      ${cards.length ? `<div class="mt12" id="tiger-store-gift-cards-admin" data-gift-cards="${cards.length}"><div class="tiny dim"><b>Gift cards sold</b> \xB7 ${cards.length} total</div><div class="tbl-wrap mt6"><table class="tbl compact"><thead><tr><th>Gift card</th><th class="r">Amount</th><th>Sent to</th><th>Bought by</th><th>Status</th><th>Credit owner</th></tr></thead><tbody>
        ${cards.map((g) => `<tr data-admin-gift-card="${esc(g.id || "")}" data-gift-status="${esc(g.status || "pending")}"><td class="small"><b>${esc(g.id)}</b></td><td class="r num">${money(g.amount)}</td><td class="small">${esc(g.recipientEmail || "")}</td><td class="small">${esc(g.buyerEmail || "")}</td><td>${tsGiftStatusBadge(g)}${!tsGiftIsPaid(g) && g.paymentStatus ? `<div class="mt4"><button class="btn xs primary" type="button" data-action="gift-card-confirm" data-id="${esc(g.id)}">Confirm payment</button></div>` : ""}</td><td class="small">${g.status === "claimed" ? esc(g.claimedByEmail || "") : `<span class="tiny dim">Not scanned yet</span>`}</td></tr>`).join("")}
      </tbody></table></div></div>` : ""}
    </div>`;
  };
  var tsCreditAdjustModal = (kind, email) => {
    const remove = kind === "remove";
    openModal({
      title: remove ? "Take away store credit" : "Add store credit",
      subtitle: "Tiger Striped Store credit",
      action: "tiger-store-credit-save",
      submitLabel: remove ? "Take away credit" : "Add credit",
      body: `<input type="hidden" id="ts-credit-kind" value="${remove ? "remove" : "add"}">
        ${field({ label: "Account email", id: "ts-credit-email", type: "email", value: String(email || ""), placeholder: "name@example.com", hint: "The credit belongs to the Tiger Striped account with this email." })}
        ${field({ label: "Amount in dollars", id: "ts-credit-amount", type: "number", value: "", placeholder: "25", min: 0.01, max: 10000, step: 0.01, hint: remove ? "You cannot take away more than the account has." : "The account can spend this credit on store goods." })}
        ${field({ label: "Note (optional)", id: "ts-credit-note", value: "", placeholder: remove ? "Why credit is being taken away" : "Why credit is being added", required: false, attrs: 'maxlength="160"' })}
        <div class="tiny dim mt8">${remove ? "Taking away credit lowers the account balance right away." : "Added credit is on the account right away and can be used at checkout."}</div>`
    });
    tigerStoreModalBright();
  };
  var giftCardPage = (param) => {
    const s2 = get();
    const me = tigerStoreMe(s2);
    const signedOut = Boolean(s2.auth?.signedOut || !s2.auth?.onboarded);
    let id = String(param || "");
    try { id = decodeURIComponent(id); } catch (err) {}
    const gift = tsGiftFind(id, s2);
    const balance = tigerStoreCreditBalance(s2, me.email);
    const canUseStore = ["sales", "admin", "contractor", "worker"].includes(s2.role);
    let body = "";
    if (!gift) {
      body = `<div class="card mt18" id="gift-card-not-found"><div class="card-head"><h3>${icon("search")}Gift card not found</h3>${badge("Check the link", "warn")}</div><div class="small muted">No Tiger Striped gift card matches this QR code or link. Check the email from the store and try the QR code again.</div><div class="btn-row mt12"><a class="btn primary" href="#/tiger-store">${icon("card")}Open the store</a></div></div>`;
    } else if (gift.paymentStatus && !tsGiftIsPaid(gift)) {
      body = `<div class="card mt18 ts-gift-claim" id="gift-card-claim" data-gift-id="${esc(gift.id)}" data-gift-status="pending" data-gift-amount="${gift.amount}">
        <div class="card-head"><h3>${icon("card")}Tiger Striped gift card \xB7 ${money(gift.amount)}</h3>${badge("Payment pending", "warn")}</div>
        <div class="small muted">This gift card is waiting for the office to confirm its payment. Once payment is confirmed, scan this link again to add the credit to your account.</div>
        <div class="btn-row mt12"><a class="btn ghost" href="#/tiger-store">${icon("card")}Open the store</a></div>
      </div>`;
    } else if (gift.status === "claimed") {
      body = `<div class="card mt18 ts-gift-claim" id="gift-card-claim" data-gift-id="${esc(gift.id)}" data-gift-status="claimed" data-gift-amount="${gift.amount}" data-credit-owner="${esc(gift.claimedByEmail || "")}">
        <div class="card-head"><h3>${icon("star")}Tiger Striped gift card \xB7 ${money(gift.amount)}</h3><div class="right flex gap8 wrap">${badge("Credit added", "ok")}${badge(`Gift card ${gift.id}`, "muted")}</div></div>
        <div class="note mt10">${icon("check")} This gift card was already scanned. <b>${money(gift.amount)}</b> credit went onto the Tiger Striped Store account <b id="gift-claimed-email">${esc(gift.claimedByEmail || "")}</b>${gift.claimedAt ? ` on ${esc(fmtDate(String(gift.claimedAt).slice(0, 10), true))}` : ""}. A gift card QR code only works once.</div>
        <div class="ts-credit-amount mt12"><span class="tiny dim">Your store credit \xB7 ${esc(me.email || "signed-in account")}</span><b id="gift-credit-balance">${money(balance)}</b></div>
        <div class="btn-row mt12">${canUseStore ? `<a class="btn primary" href="#/tiger-store" id="gift-open-store">${icon("card")}Shop with credit</a>` : ""}<a class="btn ghost" href="#/welcome">${icon("home")}Home</a></div>
      </div>`;
    } else if (signedOut) {
      body = `<div class="card mt18 ts-gift-claim" id="gift-card-claim" data-gift-id="${esc(gift.id)}" data-gift-status="pending" data-gift-amount="${gift.amount}">
        <div class="card-head"><h3>${icon("star")}Tiger Striped gift card \xB7 ${money(gift.amount)}</h3>${badge("Waiting for scan", "warn")}</div>
        <div class="small muted">Sign in to Tiger Striped on this device, then scan the QR code again to add this gift card credit to your account.</div>
        <div class="btn-row mt12"><a class="btn primary" href="#/signin">${icon("lock")}Sign in</a></div>
      </div>`;
    } else {
      body = `<div class="card mt18 ts-gift-claim" id="gift-card-claim" data-gift-id="${esc(gift.id)}" data-gift-status="pending" data-gift-amount="${gift.amount}" data-credit-email="${esc(me.email)}">
        <div class="card-head"><h3>${icon("star")}Tiger Striped gift card \xB7 ${money(gift.amount)}</h3><div class="right flex gap8 wrap">${badge("Ready to add", "tiger")}${badge(`Gift card ${gift.id}`, "muted")}</div></div>
        <div class="ts-gift-claim-amount">${money(gift.amount)}</div>
        <div class="small muted">This QR code was emailed by the Tiger Striped Store. Press the button to add the full <b>${money(gift.amount)}</b> to the Tiger Striped Store credit for <b>${esc(me.email || "this account")}</b>. The credit can buy goods at checkout. A gift card QR code works once.</div>
        <div class="btn-row mt12"><button class="btn primary" type="button" data-action="gift-card-claim" data-id="${esc(gift.id)}" id="ts-gift-claim-btn">${icon("check")}Add ${money(gift.amount)} to my store credit</button><a class="btn ghost" href="#/tiger-store">${icon("card")}Open the store</a></div>
      </div>`;
    }
    return {
      title: "Tiger Striped gift card",
      eyebrow: "Gift card",
      html: `<div class="page-head"><div><div class="flex wrap gap8 mb6">${badge("Gift card QR", "viking")}${badge("Tiger Striped Store credit", "tiger")}</div><h1>Tiger Striped gift card</h1><div class="lede">Scan the QR code from the store email on a signed-in device. The gift card amount goes onto that account's Tiger Striped Store credit, and the account and administrator can see it.</div></div><div class="actions"><a class="btn ghost" href="#/tiger-store">${icon("card")}Open the store</a></div></div>
        ${body}`
    };
  };
  var tigerStoreBooksLinkHtml = (s2 = get()) => {
    const data = tigerStoreData(s2);
    const orders = (data.orders || []).filter((o) => o && o.pay !== "xp" && o.status !== "Returned");
    const sales = round2(orders.reduce((n, o) => n + (Number(o.amountDue) || 0) + (Number(o.creditUsed) || 0), 0));
    const due = round2(orders.reduce((n, o) => n + (Number(o.amountDue) || 0), 0));
    const paid = round2(orders.reduce((n, o) => n + (o.paidAt ? Number(o.amountDue) || 0 : 0), 0));
    const pending = round2((data.giftCards || []).filter((g) => g && g.status !== "claimed").reduce((n, g) => n + (Number(g.amount) || 0), 0));
    const creditOwed = round2(tigerStoreCreditRows(s2).reduce((n, r) => n + Math.max(0, Number(r.balance) || 0), 0));
    const adTotal = round2((data.adPayments || []).reduce((n, p) => n + (Number(p && p.amount) || 0), 0));
    const giftTotal = round2((data.giftCards || []).filter((g) => g && Number(g.amount) > 0).reduce((n, g) => n + (Number(g.amount) || 0), 0));
    const giftPaidTotal = round2((data.giftCards || []).filter((g) => g && tsGiftIsPaid(g)).reduce((n, g) => n + (Number(g.amount) || 0), 0));
    return `<div class="card mt18 ts-store-books" id="tiger-store-books" data-store-sales="${sales}" data-store-due="${due}" data-credit-owed="${round2(pending + creditOwed)}" data-ad-total="${adTotal}">
      <div class="card-head"><h3>${icon("bill")}Store money in the books</h3><div class="right flex gap8 wrap">${badge("Lines up with accounting", "ok")}<a class="btn xs primary" href="#/accounting/store" id="ts-open-books">${icon("bill")}Open store &amp; ads books</a></div></div>
      <div class="grid g4">
        <div><div class="tiny dim">Store sales</div><b>${money(sales)}</b></div>
        <div><div class="tiny dim">Cash recorded</div><b>${money(round2(paid + giftPaidTotal + adTotal))}</b>${giftTotal > giftPaidTotal ? `<div class="tiny dim">${money(round2(giftTotal - giftPaidTotal))} gift cards awaiting payment</div>` : ""}</div>
        <div><div class="tiny dim">Still due from buyers</div><b>${money(round2(due - paid))}</b></div>
        <div><div class="tiny dim">Gift cards + credit owed</div><b>${money(round2(pending + creditOwed))}</b></div>
      </div>
      <div class="small muted mt10">Every dollar store order posts to Tiger Striped Store sales. Gift card sales post to the store credit liability until spent. Completed payments move from receivable to cash in the same books that hold the partner advertisement money.</div>
    </div>`;
  };
  var handlersGiftCards = {
    "gift-card-open": (id, el) => {
      const s2 = get();
      const me = tigerStoreMe(s2);
      const amount = tsGiftAmountFromItem(id) || Number(el?.dataset?.giftAmount || 0);
      if (!TS_GIFT_AMOUNTS.includes(amount)) return toast("Pick a gift card amount", "Choose $10, $25, $35, $50, $100, $500 or $1,000.", "warn");
      openModal({
        title: `Buy a ${money(amount).replace(".00", "")} Tiger Striped gift card`,
        subtitle: "QR code emailed from the store",
        action: "gift-card-buy",
        submitLabel: `Buy ${money(amount).replace(".00", "")} gift card`,
        body: `<input type="hidden" id="gc-amount" value="${amount}">
          <div class="note">${icon("card")} <b>${money(amount)} gift card.</b> We email a QR code to the address below once you buy it. Another signed-in device scans that QR code, and the full ${money(amount)} goes onto that account's Tiger Striped Store credit.</div>
          ${field({ label: "Send the gift card email to", id: "gc-recipient", type: "email", value: me.email || "", placeholder: "name@example.com", hint: "The QR code is emailed here when you buy." })}
          ${field({ label: "How to pay", id: "gc-pay-method", type: "select", options: [{ value: "card", label: "Card" }, { value: "etransfer", label: "e-Transfer" }] })}
          <div class="tiny dim mt8">Card and e-Transfer payments are confirmed by the office before the gift card can be claimed. The QR code is emailed to the recipient; it does not become store credit until the payment is confirmed and a signed-in device scans the QR code.</div>`
      });
      tigerStoreModalBright();
    },
    "gift-card-buy": async () => {
      const s2 = get();
      const me = tigerStoreMe(s2);
      const amount = Number(val("gc-amount"));
      if (!TS_GIFT_AMOUNTS.includes(amount)) return toast("Pick a gift card amount", "Choose $10, $25, $35, $50, $100, $500 or $1,000.", "warn");
      const recipient = String(val("gc-recipient") || "").trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(recipient)) return toast("Check the recipient email", "Type an email address like name@example.com for the QR code email.", "warn");
      if (/@example\.(com|org|net)$/i.test(recipient)) return toast("Use a real email address", "Use an email address that can receive the gift card QR code.", "warn");
      const method = String(val("gc-pay-method") || "card") === "etransfer" ? "etransfer" : "card";
      const data = tigerStoreData(s2);
      if (!Array.isArray(data.giftCards)) data.giftCards = [];
      let id = "";
      for (let tries = 0; tries < 6; tries += 1) {
        id = tsGiftNewId();
        if (!data.giftCards.some((g) => g && g.id === id)) break;
      }
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const link = tsGiftClaimUrl(id);
      const gift = {
        id, amount, status: "pending", recipientEmail: recipient,
        buyerEmail: me.email, buyerName: me.name || "Store buyer",
        createdAt: now, updatedAt: now, paymentMethod: method, paymentStatus: "Awaiting payment confirmation", paidAt: "",
        emailAt: "", emailId: "", emailError: "", claimedByEmail: "", claimedAt: ""
      };
      data.giftCards.push(gift);
      if (save() === false) {
        data.giftCards = data.giftCards.filter((g) => g !== gift);
        return toast("Gift card not saved", "Free a little space on this device and try again.", "warn");
      }
      const qrPng = tsQrPngBase64(link);
      const text = [
        `You have a ${money(amount)} Tiger Striped Store gift card.`,
        "",
        `Gift card code: ${id}`,
        `Scan the QR code in this email, or open this link on a signed-in device: ${link}`,
        "",
        `The full ${money(amount)} goes onto the Tiger Striped Store credit of the account signed in on the device that scans it. That credit can buy goods at checkout.`,
        "The QR code works once. Keep this email private until it is scanned.",
        "",
        "Tiger Striped"
      ].join("\n");
      const sent = await deliverEmail({
        to: recipient,
        subject: `Your ${money(amount)} Tiger Striped gift card`,
        text,
        attachments: qrPng ? [{ filename: `tiger-striped-gift-card-${id}-qr.png`, contentType: "image/png", content: qrPng }] : []
      });
      if (sent && sent.ok) {
        gift.emailAt = (/* @__PURE__ */ new Date()).toISOString();
        gift.emailId = String(sent.id || "");
        gift.emailError = "";
      } else {
        gift.emailError = String(sent?.reason || "not sent");
      }
      addAudit({ action: "Gift card ordered", subject: id, outcome: `${money(amount)} gift card for ${recipient} bought by ${me.email || "store account"} \xB7 awaiting payment confirmation \xB7 ${gift.emailAt ? "QR code emailed" : `email not sent (${gift.emailError})`}` });
      save();
      if (typeof reconcile === "function") reconcile();
      openModal({
        title: "Gift card emailed",
        subtitle: `${money(amount)} to ${recipient}`,
        hideCancel: true,
        body: `<div class="ts-gc-sent" data-gift-id="${esc(id)}" data-gift-email-sent="${gift.emailAt ? "1" : "0"}">
          <div class="ts-gc-sent-head"><div><b>${money(amount)} Tiger Striped gift card</b><div class="tiny dim">Gift card ${esc(id)}</div></div>${badge(gift.emailAt ? `Email sent to ${recipient}` : "Email not sent", gift.emailAt ? "ok" : "warn")}</div>
          <div class="ts-gc-sent-body"><div class="ts-gc-sent-qr">${qrSvg(link, { px: 190, label: "Tiger Striped gift card QR code" })}</div><div><div class="small">${gift.emailAt ? `The QR code is in the email sent to <b>${esc(recipient)}</b>.` : `The email could not be sent now (${esc(gift.emailError)}). This is the QR code and link for the gift card.`}</div>          <div class="small mt8">Scan this QR code on another device that is signed in to Tiger Striped. The full <b>${money(amount)}</b> goes onto that account's Tiger Striped Store credit. The QR code works once. The office must confirm the payment before the QR code can be claimed.</div><div class="tiny dim qr-card-link mt8" id="gc-claim-link">${esc(link)}</div></div></div>
          <div class="btn-row mt12"><a class="btn sm primary" href="#/tiger-store">${icon("card")}Back to the store</a></div>
        </div>`
      });
      tigerStoreModalBright();
      toast(gift.emailAt ? "Gift card emailed" : "Gift card saved", gift.emailAt ? `QR code sent to ${recipient}. Scan it on another signed-in device to add ${money(amount)} credit.` : "The QR code email could not be sent now. The QR code and link are on screen.", gift.emailAt ? "ok" : "warn");
    },
    "gift-card-confirm": (id) => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Office only", "The office confirms gift card payments.", "warn");
      const gift = tsGiftFind(String(id || ""), s2);
      if (!gift) return toast("Gift card not found", "That gift card is no longer on file.", "warn");
      if (tsGiftIsPaid(gift)) return toast("Already confirmed", "This gift card payment is already confirmed.", "info");
      const now = (/* @__PURE__ */ new Date()).toISOString();
      gift.paymentStatus = "Paid";
      gift.paidAt = now;
      gift.updatedAt = now;
      gift.paymentConfirmedBy = tigerStoreMe(s2).email || "office";
      addAudit({ action: "Gift card payment confirmed", subject: gift.id, outcome: `${money(gift.amount)} \xB7 ${gift.recipientEmail || ""} \xB7 confirmed by ${gift.paymentConfirmedBy}` });
      if (save() === false) {
        gift.paymentStatus = "Awaiting payment confirmation";
        gift.paidAt = "";
        gift.paymentConfirmedBy = "";
        return toast("Could not save that", "Free a little space and try again.", "warn");
      }
      if (typeof creditCompanyFunds === "function") creditCompanyFunds(Number(gift.amount) || 0, `Gift card sale \xB7 ${gift.id} \xB7 ${gift.recipientEmail || ""}`, { kind: "gift-card", base: Number(gift.amount) || 0, gst: 0 });
      if (typeof reconcile === "function") reconcile();
      toast("Gift card payment confirmed", `${money(gift.amount)} \xB7 ${gift.recipientEmail || "recipient"} can now claim the QR code.`, "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "gift-card-claim": (id) => {
      const s2 = get();
      const me = tigerStoreMe(s2);
      const gift = tsGiftFind(String(id || ""), s2);
      if (!gift) return toast("Gift card not found", "No Tiger Striped gift card matches this QR code.", "warn");
      if (gift.status === "claimed") return toast("Gift card already used", `This gift card was added to ${gift.claimedByEmail || "a store account"}. A QR code only works once.`, "warn");
      if (gift.paymentStatus && !tsGiftIsPaid(gift)) return toast("Payment not confirmed", "The office has not confirmed payment for this gift card yet. Try the QR code again once payment is confirmed.", "warn");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(me.email)) return toast("Sign in first", "Sign in to Tiger Striped on this device to add the gift card credit.", "warn");
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const beforeGift = { status: gift.status, claimedByEmail: gift.claimedByEmail, claimedAt: gift.claimedAt, updatedAt: gift.updatedAt };
      const moved = tigerStoreCreditMove(s2, me.email, gift.amount, { kind: "gift-card", giftCardId: gift.id, note: `Gift card ${gift.id} scanned`, by: me.email, name: me.name, at: now });
      if (!moved.ok) return toast("Gift card not added", moved.error || "The gift card could not be added.", "warn");
      gift.status = "claimed";
      gift.claimedByEmail = moved.row.email;
      gift.claimedAt = now;
      gift.updatedAt = now;
      addAudit({ action: "Gift card scanned", subject: gift.id, outcome: `${money(gift.amount)} added to ${moved.row.email} Tiger Striped Store credit` });
      if (save() === false) {
        tigerStoreCreditUndo(s2, moved);
        Object.assign(gift, beforeGift);
        return toast("Gift card not added", "Free a little space on this device and try again.", "warn");
      }
      toast("Gift card added", `${money(gift.amount)} credit is on ${moved.row.email}'s Tiger Striped Store account.`, "ok");
    },
    "tiger-store-credit-open-add": (id) => tsCreditAdjustModal("add", String(id || "").trim().toLowerCase()),
    "tiger-store-credit-open-remove": (id) => tsCreditAdjustModal("remove", String(id || "").trim().toLowerCase()),
    "tiger-store-credit-save": () => {
      const s2 = get();
      if (s2.role !== "admin") {
        closeModal();
        return toast("Only the administrator can change store credit", "Ask the owner to add or take away store credit.", "warn");
      }
      const kind = String(val("ts-credit-kind") || "add") === "remove" ? "remove" : "add";
      const email = String(val("ts-credit-email") || "").trim().toLowerCase();
      const amount = round2(Number(val("ts-credit-amount")));
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast("Check the account email", "Type the email of the account that owns the credit.", "warn");
      if (!Number.isFinite(amount) || amount <= 0) return toast("Enter an amount", "Type a dollar amount greater than zero.", "warn");
      if (amount > 10000) return toast("Amount too large", "Add or take away up to $10,000 at a time.", "warn");
      if (kind === "remove" && !tigerStoreCreditFor(s2, email, false)) return toast("No credit on that account", `${email} has no Tiger Striped Store credit yet.`, "warn");
      const me = tigerStoreMe(s2);
      const contractor = (s2.roofing?.contractors || []).find((c) => c && String(c.email || "").toLowerCase() === email);
      const staff = [s2.profile, ...(Array.isArray(s2.staffAccounts) ? s2.staffAccounts : [])].find((p) => p && String(p.email || "").toLowerCase() === email);
      const name = String(contractor?.company || contractor?.name || staff?.name || staff?.company || "").slice(0, 80);
      const note = String(val("ts-credit-note") || "").slice(0, 160) || (kind === "remove" ? "Credit taken away by the administrator" : "Credit added by the administrator");
      const moved = tigerStoreCreditMove(s2, email, kind === "remove" ? -amount : amount, { kind: kind === "remove" ? "admin-remove" : "admin-add", note, by: me.email || "admin", name });
      if (!moved.ok) return toast("Credit not changed", moved.error || "The credit could not be changed.", "warn");
      addAudit({ action: kind === "remove" ? "Store credit taken away" : "Store credit added", subject: email, outcome: `${kind === "remove" ? "-" : "+"}${money(amount)} \xB7 balance ${money(moved.balance)}${note ? ` \xB7 ${note}` : ""}` });
      if (save() === false) {
        tigerStoreCreditUndo(s2, moved);
        return toast("Could not save the credit change", "Free a little space on this device and try again.", "warn");
      }
      if (typeof reconcile === "function") reconcile();
      closeModal();
      toast(kind === "remove" ? "Store credit taken away" : "Store credit added", `${money(amount)} ${kind === "remove" ? "taken away from" : "added to"} ${email}. New balance ${money(moved.balance)}.`, "ok");
    }
  };

  var tigerStoreCardHtml = (item, spender, canManage) => {
    if ((item.category || "") === "Gift Cards") {
      const gcCash = tigerStoreCash(item.price);
      const gcXp = tigerStoreXp(item.xp);
      const gcStock = tigerStoreStock(item.stock);
      const gcIsNew = tigerStoreIsNew(item);
      const gcAmount = tsGiftAmountFromItem(item.id) || gcCash || 0;
      return `<article class="card ts-store-item ts-gift-card-item" data-store-item="${esc(item.id)}" data-category="Gift Cards" data-price="${gcCash || ""}" data-xp="${gcXp || ""}" data-stock="${gcStock === null ? "" : gcStock}" data-new="${gcIsNew ? "1" : "0"}" data-search="${esc(tsStoreItemSearchText(item))}">
        ${tigerStoreMediaHtml(item)}
        <div class="between wrap" style="gap:8px;align-items:flex-start">
          <div class="flex gap10" style="align-items:center;min-width:0">
            <span class="ts-store-ico">${icon("card")}</span>
            <div style="min-width:0"><h3 class="ts-store-name"><a class="ts-store-name-link" href="${tigerStoreProductPath(item)}">${esc(item.name)}</a></h3><div class="tiny dim">Gift Cards \xB7 emailed QR code${gcIsNew ? " \xB7 new" : ""}</div></div>
          </div>
          <span class="flex gap6 wrap">${gcIsNew ? `<span class="badge ok ts-new-badge">New</span> ` : ""}${badge("Tiger Striped", "tiger")}</span>
        </div>
        <p class="small muted ts-store-desc">${esc(item.description || "")}</p>
        ${tigerStorePriceHtml(item)}
        <div class="tiny dim ts-store-rate">${icon("star")}Credit goes on the account that scans the emailed QR code <a class="ts-store-detail-link" href="${tigerStoreProductPath(item)}">View details</a></div>
        ${tigerStoreStockHtml(item)}
        <div class="ts-store-buy"><button class="btn sm primary" type="button" data-action="gift-card-open" data-id="${esc(item.id)}" id="ts-buy-gift-${esc(item.id)}">${icon("card")}Buy ${money(gcAmount).replace(".00", "")} gift card</button></div>
        ${canManage ? `<div class="ts-store-admin-actions"><button class="btn xs ghost" type="button" data-action="tiger-store-item-edit" data-id="${esc(item.id)}">${icon("settings")}Edit item</button><button class="btn xs ghost" type="button" data-action="tiger-store-item-toggle" data-id="${esc(item.id)}">${icon("x")}${item.active === false ? "Put back" : "Take off"}</button></div>` : ""}
      </article>`;
    }
    const cash = tigerStoreCash(item.price);
    const xp = tigerStoreXp(item.xp);
    const stock = tigerStoreStock(item.stock);
    const soldOut = stock !== null && stock <= 0;
    const genders = tigerStoreGenders(item);
    const gender = genders[0];
    const sizes = tigerStoreSizeOptions(item, gender);
    const short = xp && spender ? Math.max(0, tsXpNetWithUpgrade(xp, spender) - Number(spender.available || 0)) : 0;
    const xpAttrs = `data-action="tiger-store-add-cart" data-id="${esc(item.id)}" data-pay="xp"`;
    const cashAttrs = `data-action="tiger-store-add-cart" data-id="${esc(item.id)}" data-pay="cash"`;
    const xpButton = !xp
      ? `<span class="tiny dim">XP price not set yet</span>`
      : !spender
        ? `<button class="btn sm subtle" type="button" disabled title="Only signed-in partners and crews can spend XP">${icon("star")}XP for partners &amp; crews</button>`
        : soldOut
          ? `<button class="btn sm subtle" type="button" disabled id="ts-add-xp-${esc(item.id)}">Sold out</button>`
          : short > 0
            ? `<button class="btn sm subtle" type="button" disabled id="ts-xp-short-${esc(item.id)}">Need ${numFmt(short)} more XP</button>`
            : `<button class="btn sm primary" type="button" ${xpAttrs} id="ts-add-xp-${esc(item.id)}">${icon("star")}Add with XP \xB7 ${numFmt(xp)} XP</button>`;
    const cashButton = !cash
      ? `<span class="tiny dim">Dollar price not set yet</span>`
      : soldOut
        ? `<button class="btn sm ghost" type="button" disabled id="ts-add-cash-${esc(item.id)}">Sold out</button>`
        : `<button class="btn sm ghost" type="button" ${cashAttrs} id="ts-add-cash-${esc(item.id)}">${icon("card")}Add for ${money(cash)}</button>`;
    const ph = tigerStoreMediaHtml(item);
    const isNew = tigerStoreIsNew(item);
    const deal = tigerStoreDealForItem(item.id);
    return `<article class="card ts-store-item" data-store-item="${esc(item.id)}" data-category="${esc(item.category || "Other")}" data-price="${cash || ""}" data-xp="${xp || ""}" data-stock="${stock === null ? "" : stock}" data-new="${isNew ? "1" : "0"}" data-search="${esc(tsStoreItemSearchText(item))}">
      ${ph}
      <div class="between wrap" style="gap:8px;align-items:flex-start">
        <div class="flex gap10" style="align-items:center;min-width:0">
          <span class="ts-store-ico">${icon(tigerStoreCatIcon(item.category))}</span>
          <div style="min-width:0"><h3 class="ts-store-name"><a class="ts-store-name-link" href="${tigerStoreProductPath(item)}">${esc(item.name)}</a></h3><div class="tiny dim">${esc(item.category || "Other")} \xB7 delivered by mail${isNew ? " \xB7 new" : ""}</div></div>
        </div>
        <span class="flex gap6 wrap">${isNew ? `<span class="badge ok ts-new-badge">New</span> ` : ""}${badge("Tiger Striped", "tiger")}</span>
      </div>
      <p class="small muted ts-store-desc">${esc(item.description || "")}</p>
      ${tigerStorePriceHtml(item)}
      <div class="tiny dim ts-store-rate">${icon("star")}Earn ${esc(XP_TRADE_RATE_TEXT)} <a class="ts-store-detail-link" href="${tigerStoreProductPath(item)}">View details</a></div>
      ${deal ? `<div class="tiny ts-store-deal" data-deal-item="${esc(item.id)}">${icon("card")}Bundle deal: ${esc(deal.label)} \xB7 dollar orders</div>` : ""}
      ${tigerStoreStockHtml(item)}
      ${soldOut ? tigerStoreBackInStockHtml(item, spender) : ""}
      <div class="ts-store-opts">
        <label class="field ts-store-field" for="ts-gender-${esc(item.id)}"><span>Gender</span><select class="ts-gender" id="ts-gender-${esc(item.id)}" data-item-id="${esc(item.id)}">${genders.map((g) => `<option value="${esc(g)}">${esc(g)}</option>`).join("")}</select></label>
        <label class="field ts-store-field" for="ts-size-${esc(item.id)}"><span>Size</span><select class="ts-size" id="ts-size-${esc(item.id)}" data-item-id="${esc(item.id)}">${sizes.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join("")}</select></label>
      </div>
      <div class="ts-store-buy">${xpButton}${cashButton}</div>
      ${canManage ? `<div class="ts-store-admin-actions"><button class="btn xs ghost" type="button" data-action="tiger-store-item-edit" data-id="${esc(item.id)}">${icon("settings")}Edit item</button><button class="btn xs ghost" type="button" data-action="tiger-store-item-toggle" data-id="${esc(item.id)}">${icon("x")}Take off store</button></div>` : ""}
    </article>`;
  };
  /* The cart lives in the top bar for the whole member portal. */
  var tigerStoreCartCount = (s2 = get()) => tigerStoreCartLines(s2).reduce((sum, line) => sum + tsLineQty(line), 0);
  /* Discount codes: the office makes a code such as CREW10 for percent or
     dollars off dollar orders. The buyer types the code in the cart. Bundle
     deals run first, then the code comes off the dollar total after them. */
  var tigerStoreDiscountCodes = (s2 = get()) => {
    const data = tigerStoreData(s2);
    if (!Array.isArray(data.discountCodes)) data.discountCodes = [];
    return data.discountCodes;
  };
  var tigerStoreDiscountCodeText = (row) => !row ? "" : row.kind === "cash" ? `${money(row.value)} off` : `${numFmt(row.value)}% off`;
  var tigerStoreFindDiscount = (code, s2 = get()) => {
    const up = String(code || "").trim().toUpperCase();
    if (!up) return null;
    return tigerStoreDiscountCodes(s2).find((row) => String(row.code) === up) || null;
  };
  var tigerStoreCartCode = (s2 = get()) => {
    const data = tigerStoreData(s2);
    if (!data.cartCodes || typeof data.cartCodes !== "object" || Array.isArray(data.cartCodes)) data.cartCodes = {};
    return String(data.cartCodes[tigerStoreCartKey(s2)] || "").toUpperCase();
  };
  var tigerStoreSetCartCode = (code, s2 = get()) => {
    const data = tigerStoreData(s2);
    if (!data.cartCodes || typeof data.cartCodes !== "object" || Array.isArray(data.cartCodes)) data.cartCodes = {};
    const key = tigerStoreCartKey(s2);
    const up = String(code || "").trim().toUpperCase();
    if (up) data.cartCodes[key] = up;
    else delete data.cartCodes[key];
  };
  var tigerStoreDiscountForCash = (code, cashAfterDeals, s2 = get()) => {
    const up = String(code || "").trim().toUpperCase();
    if (!up) return { ok: false, reason: "empty", code: "", saving: 0, label: "", message: "Type a discount code first." };
    const row = tigerStoreFindDiscount(up, s2);
    if (!row) return { ok: false, reason: "not-found", code: up, saving: 0, label: "", message: `Code ${up} does not exist.` };
    if (row.active === false) return { ok: false, reason: "off", code: up, saving: 0, label: "", message: `Code ${up} is turned off.` };
    const base = round2(Math.max(0, Number(cashAfterDeals) || 0));
    if (base <= 0) return { ok: false, reason: "no-cash", code: up, saving: 0, label: "", message: `Code ${up} needs a dollar item in the cart.` };
    const rawSave = row.kind === "percent" ? base * (Number(row.value) || 0) / 100 : Number(row.value) || 0;
    const saving = round2(Math.min(base, Math.max(0, rawSave)));
    if (saving <= 0) return { ok: false, reason: "zero", code: up, saving: 0, label: "", message: `Code ${up} takes nothing off this cart.` };
    return { ok: true, code: row.code, id: row.id, kind: row.kind, value: row.value, saving, label: tigerStoreDiscountCodeText(row), message: `Code ${row.code} applied: ${tigerStoreDiscountCodeText(row)}.` };
  };
  /* Bundle deals: buy a set number of the same item with dollars and save on
     each group. XP orders keep their plain XP price and get no dollar deal. */
  var TS_STORE_DEALS = [
    { id: "bundle-shirt", itemId: "ts-shirt", need: 2, save: 5, label: "2 Tiger striped shirts save $5" },
    { id: "bundle-polo", itemId: "ts-polo-shirt", need: 2, save: 5, label: "2 Tiger striped polo shirts save $5" },
    { id: "bundle-hoodie", itemId: "ts-hoodie", need: 2, save: 10, label: "2 Tiger striped pullover hoodies save $10" }
  ];
  var tigerStoreDealForItem = (itemId) => TS_STORE_DEALS.find((d) => String(d.itemId) === String(itemId || "")) || null;
  var tigerStoreApplyDeals = (entries) => {
    const out = [];
    TS_STORE_DEALS.forEach((deal) => {
      const qty = (Array.isArray(entries) ? entries : []).filter((e) => e && !e.isXp && String(e.itemId) === String(deal.itemId)).reduce((sum, e) => sum + (Number(e.qty) || 0), 0);
      const pairs = Math.floor(qty / deal.need);
      if (pairs > 0) out.push({ ...deal, qty, pairs, save: round2(pairs * deal.save) });
    });
    return out;
  };
  var tigerStoreCartTotals = (s2 = get(), lines = tigerStoreCartLines(s2)) => {
    let xp = 0;
    let subtotal = 0;
    let count = 0;
    const entries = [];
    lines.forEach((line) => {
      const item = tigerStoreItemById(line.itemId, s2);
      if (!item) return;
      const qty = tsLineQty(line);
      count += qty;
      if (line.pay === "xp") xp += (tigerStoreXp(item.xp) || 0) * qty;
      else subtotal += (tigerStoreCash(item.price) || 0) * qty;
      entries.push({ itemId: line.itemId, qty, isXp: line.pay === "xp" });
    });
    subtotal = round2(subtotal);
    const deals = tigerStoreApplyDeals(entries);
    const discount = round2(deals.reduce((sum, d) => sum + d.save, 0));
    const cashBeforeCode = round2(Math.max(0, subtotal - discount));
    const appliedCode = tigerStoreCartCode(s2);
    const codeTry = tigerStoreDiscountForCash(appliedCode, cashBeforeCode, s2);
    const codeSaving = codeTry.ok ? codeTry.saving : 0;
    const cash = round2(Math.max(0, cashBeforeCode - codeSaving));
    const creditAvailable = tigerStoreCreditBalance(s2, tigerStoreMe(s2).email);
    const creditApplied = tsCartUseCredit ? round2(Math.min(cash, creditAvailable)) : 0;
    const cashDue = round2(Math.max(0, cash - creditApplied));
    /* Super XP upgrade: one super token takes 10% off the XP total of the cart. */
    const xpList = xp;
    const xpSuper = Boolean(tsCartSuperUpgrade && xpList > 0);
    const xpSuperSave = xpSuper ? Math.floor(xpList * XP_STORE_SUPER_UPGRADE.pct) : 0;
    xp = xpList - xpSuperSave;
    return { xp, xpList, xpSuper, xpSuperSave, superTokens: xpSuper ? 1 : 0, cash, cashBeforeCode, subtotal, discount, deals, count, code: codeTry.code, codeOk: codeTry.ok, codeSaving, codeLabel: codeTry.ok ? codeTry.label : "", codeMessage: codeTry.message, codeKind: codeTry.kind || "", codeValue: codeTry.value || 0, creditAvailable, creditApplied, cashDue };
  };
  var tigerStoreCartTotalsHtml = (s2, totals, spender = null) => {
    const hasCash = totals.subtotal > 0;
    const enoughXp = !totals.xp || spender && spender.available >= totals.xp;
    return `<div class="ts-cart-totals" id="ts-cart-totals" data-subtotal="${totals.subtotal}" data-savings="${totals.discount}" data-code="${esc(totals.code || "")}" data-code-ok="${totals.codeOk ? "1" : "0"}" data-code-saving="${totals.codeSaving}" data-total="${totals.cashDue}" data-credit-available="${totals.creditAvailable}" data-credit-applied="${totals.creditApplied}" data-cash-due="${totals.cashDue}" data-xp="${totals.xp}" data-xp-list="${totals.xpList || 0}" data-xp-super="${totals.xpSuper ? "1" : "0"}" data-xp-super-save="${totals.xpSuperSave || 0}">${totals.xpSuper ? `<div><span>XP price</span><b>${numFmt(totals.xpList)} XP</b></div><div class="ts-cart-deal" id="ts-cart-xp-super-save" data-save="${totals.xpSuperSave}"><span>Super XP upgrade \xB7 1 super token</span><b>\u2212${numFmt(totals.xpSuperSave)} XP</b></div>` : ""}${totals.xp ? `<div><span>${totals.xpSuper ? "XP total after upgrade" : "XP total"}</span><b>${numFmt(totals.xp)} XP</b></div>` : ""}${totals.xp && spender ? `<div class="tiny ${enoughXp ? "dim" : "warn"}"><span>XP available</span><b>${numFmt(spender.available)} XP</b></div>` : ""}${hasCash && totals.discount ? `<div><span>Dollar subtotal</span><b>${money(totals.subtotal)}</b></div><div class="ts-cart-deal" id="ts-cart-savings"><span>Bundle savings</span><b>\u2212${money(totals.discount)}</b></div>` : ""}${hasCash && totals.codeSaving ? `<div class="ts-cart-code-save" id="ts-cart-code-save" data-code="${esc(totals.code)}"><span>Discount code ${esc(totals.code)} (${esc(totals.codeLabel)})</span><b>\u2212${money(totals.codeSaving)}</b></div>` : ""}${hasCash ? `<div><span>Dollar total</span><b id="ts-cart-dollar-total">${money(totals.cash)}</b></div>` : ""}${hasCash && totals.creditAvailable > 0 ? `<div class="ts-cart-credit-line" id="ts-cart-credit-line"><span>Store credit used</span><b>\u2212${money(totals.creditApplied)}</b></div><div><span>Due now</span><b id="ts-cart-credit-due">${money(totals.cashDue)}</b></div>` : ""}</div>`;
  };
  var tigerStoreCartDiscountHtml = (totals) => {
    const applied = Boolean(totals.code);
    return `<div class="card mt12 ts-disc-box" id="ts-discount-box" data-code="${esc(totals.code || "")}" data-ok="${totals.codeOk ? "1" : "0"}" data-saving="${totals.codeSaving}">
        <label class="field ts-disc-field" for="ts-discount-code"><span>${icon("card")}Discount code</span><input type="text" id="ts-discount-code" value="${esc(totals.code || "")}" placeholder="For example CREW10" autocomplete="off" maxlength="20"></label>
        <div class="btn-row mt8"><button class="btn sm ghost" type="button" data-action="tiger-store-discount-apply" id="ts-discount-apply">${icon("card")}Apply code</button>${applied ? `<button class="btn sm ghost" type="button" data-action="tiger-store-discount-remove" id="ts-discount-remove">${icon("x")}Remove code</button>` : ""}</div>
        <div class="tiny ${applied ? totals.codeOk ? "ts-disc-ok" : "warn" : "dim"} mt6" id="ts-discount-note">${applied ? totals.codeOk ? `${icon("card")}Code <b>${esc(totals.code)}</b> applied: ${esc(totals.codeLabel)}. You save ${money(totals.codeSaving)}.` : `${icon("alert")}${esc(totals.codeMessage || "This code cannot be used.")}` : "Have a code from the office? Type it here and press Apply code. Codes work on dollar orders."}</div>
      </div>`;
  };
  var tigerStoreCartSubmitLabel = (totals) => {
    const due = Number(totals.cashDue) || 0;
    const hasCash = due > 0;
    return hasCash && totals.xp ? `Place order \xB7 ${numFmt(totals.xp)} XP + ${money(due)}` : totals.xp ? `Place order \xB7 ${numFmt(totals.xp)} XP` : hasCash ? `Place order \xB7 ${money(due)}` : totals.creditApplied > 0 ? `Place order \xB7 paid with store credit` : `Place order \xB7 ${money(due)}`;
  };
  var tigerStorePaintCartTotals = (s2 = get()) => {
    const totals = tigerStoreCartTotals(s2);
    const tEl = document.getElementById("ts-cart-totals");
    if (tEl) tEl.outerHTML = tigerStoreCartTotalsHtml(s2, totals, xpSpender(s2));
    const dEl = document.getElementById("ts-discount-box");
    if (dEl) dEl.outerHTML = tigerStoreCartDiscountHtml(totals);
    const sub = document.querySelector("#modal-root .modal button[type=submit]");
    if (sub) sub.textContent = tigerStoreCartSubmitLabel(totals);
    const useBox = document.getElementById("ts-credit-use-box");
    if (useBox) {
      const note = useBox.querySelector(".ts-credit-note");
      if (note) note.textContent = `${tigerStoreMe(s2).email} \xB7 ${totals.creditApplied > 0 ? `Using ${money(totals.creditApplied)} on this order` : "Not using store credit on this order"}.`;
    }
    return totals;
  };
  var tigerStoreCartButtonHtml = (s2 = get()) => {
    if (!s2 || s2.role === "customer" || s2.role === "guest") return "";
    if (!["sales", "admin", "contractor", "worker"].includes(s2.role)) return "";
    const count = tigerStoreCartCount(s2);
    return `<button class="btn xs ghost ts-cart-top" type="button" data-action="tiger-store-cart-open" id="ts-cart-button" aria-label="Tiger Striped Store cart, ${count} item${count === 1 ? "" : "s"}">${icon("card")}<span class="ts-cart-top-label">Cart</span><span class="ts-cart-count" id="ts-cart-count">${count}</span></button>`;
  };
  /* Card payment readiness comes from the server, which owns the Stripe and
     PayPal keys. Without keys both stay off and show "not set up yet". */
  var tsPayStatus = { checked: false, at: 0, stripe: false, paypal: false, loading: null };
  var tigerStorePayStatusHtml = () => {
    const row = (key, name, ready, hint) => `<div class="ts-pay-row" data-provider="${key}" data-ready="${ready ? "1" : "0"}"><div><b>${name}</b><div class="tiny dim">${hint}</div></div><div>${ready ? badge("Ready for checkout", "ok") : badge("Not set up yet", "muted")}</div></div>`;
    return `${row("stripe", "Stripe card payments", tsPayStatus.stripe, "Add STRIPE_SECRET_KEY on the server to turn on Stripe. Customers then pick Stripe at checkout and pay on Stripe's secure page.")}
      ${row("paypal", "PayPal", tsPayStatus.paypal, "Add PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET on the server (and PAYPAL_ENV=live for live payments). Customers then pick PayPal at checkout.")}
      <div class="tiny dim mt8">${tsPayStatus.stripe || tsPayStatus.paypal ? "Card payment choices are live at checkout. Pay on delivery stays available too." : "Pay on delivery (e-transfer or cash) stays on for every dollar order. Connect Stripe or PayPal when the keys are ready and the choice appears at checkout."}</div>`;
  };
  /* Only configured payment methods appear in the checkout list. A method
     without server keys is left out, not shown as a dead option. */
  var tigerStorePayOptionsHtml = () => `<option value="delivery">Pay on delivery (e-transfer or cash)</option>${tsPayStatus.stripe ? `<option value="stripe">Stripe card</option>` : ""}${tsPayStatus.paypal ? `<option value="paypal">PayPal</option>` : ""}`;
  var tigerStorePaySelectHtml = () => `<select id="ts-cart-pay" name="ts-cart-pay">${tigerStorePayOptionsHtml()}</select>`;
  var tigerStorePaintPayStatus = () => {
    const host = document.getElementById("tiger-store-payment-status");
    if (host) host.innerHTML = tigerStorePayStatusHtml();
    const badgeHost = document.getElementById("ts-pay-badge");
    if (badgeHost) badgeHost.innerHTML = badge(tsPayStatus.stripe || tsPayStatus.paypal ? "Card payments ready" : "Waiting for API keys", tsPayStatus.stripe || tsPayStatus.paypal ? "ok" : "muted");
    const sel = document.getElementById("ts-cart-pay");
    if (sel) {
      const was = sel.value || "delivery";
      sel.innerHTML = tigerStorePayOptionsHtml();
      const canPick = was === "delivery" || (was === "stripe" && tsPayStatus.stripe) || (was === "paypal" && tsPayStatus.paypal);
      sel.value = canPick ? was : "delivery";
    }
    const note = document.getElementById("ts-cart-pay-note");
    if (note) note.textContent = tsPayStatus.stripe || tsPayStatus.paypal ? "Card payments are ready. Pick how to pay; Stripe or PayPal opens its secure page." : "Card payments are not set up yet. Pay by e-transfer or cash on delivery.";
  };
  var tigerStoreFetchPayStatus = (force = false) => {
    if (!force && tsPayStatus.checked && Date.now() - tsPayStatus.at < 60000) return Promise.resolve(tsPayStatus);
    if (tsPayStatus.loading && !force) return tsPayStatus.loading;
    tsPayStatus.loading = fetch("/api/store/payments/status", { credentials: "same-origin", cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((out) => {
        tsPayStatus.checked = true;
        tsPayStatus.at = Date.now();
        tsPayStatus.stripe = Boolean(out && out.ok && out.stripe && out.stripe.configured);
        tsPayStatus.paypal = Boolean(out && out.ok && out.paypal && out.paypal.configured);
        tsPayStatus.loading = null;
        tigerStorePaintPayStatus();
        return tsPayStatus;
      })
      .catch(() => {
        tsPayStatus.checked = true;
        tsPayStatus.at = Date.now();
        tsPayStatus.stripe = false;
        tsPayStatus.paypal = false;
        tsPayStatus.loading = null;
        tigerStorePaintPayStatus();
        return tsPayStatus;
      });
    return tsPayStatus.loading;
  };
  var tigerStoreMissingPriceItems = (s2 = get()) => tigerStoreItems(s2).filter((item) => item && (!tigerStoreCash(item.price) || !tigerStoreXp(item.xp)));
  var tigerStorePaymentLabel = (method) => method === "stripe" ? "Stripe card" : method === "paypal" ? "PayPal" : method === "credit" ? "Store credit" : "Pay on delivery (e-transfer or cash)";
  var tigerStoreOrderIsPaid = (o) => {
    if (!o) return false;
    const status = String(o.paymentStatus || "");
    return Boolean(o.paidAt) || status === "Paid" || /^Paid\b/i.test(status);
  };
  var tigerStoreOrderPaySummary = (o) => {
    if (!o) return "";
    if (o.pay === "xp") return `${numFmt(o.xpSpent)} XP`;
    const due = round2(Number(o.amountDue) || 0);
    const credit = round2(Number(o.creditUsed) || 0);
    const method = tigerStorePaymentLabel(o.paymentMethod || "delivery");
    const paid = tigerStoreOrderIsPaid(o);
    const status = String(o.paymentStatus || "");
    if (credit > 5e-3 && due <= 5e-3) return `${money(credit)} paid with store credit`;
    if (credit > 5e-3) {
      const tail = paid ? `paid by ${o.paymentMethod === "delivery" ? "e-transfer or cash" : method}` : o.paymentMethod === "delivery" || !o.paymentMethod ? "due by e-transfer or cash on delivery" : `${method}${status ? ` \xB7 ${status}` : " \xB7 payment pending"}`;
      return `${money(credit)} store credit + ${money(due)} ${tail}`;
    }
    if (paid) return `${money(due)} paid${o.paymentMethod && o.paymentMethod !== "delivery" ? ` by ${method}` : o.paymentMethod === "delivery" ? " by e-transfer or cash" : ""}`;
    if (o.paymentMethod === "delivery" || !o.paymentMethod) return `${money(due)} due by e-transfer or cash on delivery`;
    return `${money(due)} ${method}${status ? ` \xB7 ${status}` : " \xB7 payment pending"}`;
  };
  /* ---------- Bestsellers, today's deals and partner advertising ---------- */
  var TS_AD_TIER_PRICE = 2500;
  var TS_AD_TIER_DAYS = 365;
  var TS_AD_GST_RATE = 0.05;
  var TS_AD_PAGES = [
    { id: "store", nav: "tiger-store", label: "Tiger Striped Store" },
    { id: "welcome", nav: "welcome", label: "Welcome page" },
    { id: "partners", nav: "partners", label: "Partners portal" },
    { id: "auctions", nav: "auctions", label: "Auction feed" },
    { id: "customer", nav: "customer-welcome", label: "Customer portal" }
  ];
  var TS_AD_FONTS = [
    { id: "Arial", label: "Arial", css: "Arial, Helvetica, sans-serif" },
    { id: "Georgia", label: "Georgia", css: "Georgia, 'Times New Roman', serif" },
    { id: "Trebuchet MS", label: "Trebuchet MS", css: "'Trebuchet MS', Verdana, sans-serif" },
    { id: "Impact", label: "Impact", css: "Impact, 'Arial Black', sans-serif" },
    { id: "Courier New", label: "Courier New", css: "'Courier New', Courier, monospace" },
    { id: "Verdana", label: "Verdana", css: "Verdana, Geneva, sans-serif" }
  ];
  var TS_AD_DEFAULT_COLORS = { bg: "#fff4e6", ink: "#23150c", accent: "#ff6b1a" };
  var tsAdColor = (value, fallback) => /^#[0-9a-f]{6}$/i.test(String(value || "")) ? String(value).toLowerCase() : fallback;
  var tsAdFont = (id) => TS_AD_FONTS.find((f) => f.id === String(id || "")) || TS_AD_FONTS[0];
  var tsAdContrast = (hex) => {
    const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex || ""));
    if (!m) return "#ffffff";
    const rgb = [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)].map((v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    const lum = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
    return lum > 0.55 ? "#23150c" : "#ffffff";
  };
  var tsAdMediaValid = (data, kinds, max = 4200000) => {
    const s = String(data || "");
    if (!s || s.length > max) return "";
    const rules = {
      image: /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i,
      video: /^data:video\/(mp4|webm|ogg|quicktime);base64,[A-Za-z0-9+/=]+$/i,
      audio: /^data:audio\/(mpeg|mp3|wav|x-wav|ogg|mp4|m4a|x-m4a|aac|webm);base64,[A-Za-z0-9+/=]+$/i
    };
    if ((Array.isArray(kinds) ? kinds : [kinds]).some((kind) => rules[kind] && rules[kind].test(s))) return s;
    if (/^(\.\/)?photos\/[\w.-]+\.(jpg|jpeg|png|webp|gif|webm|mp4|ogv|ogg|mov|mp3|wav|m4a|aac)$/i.test(s)) return s;
    if (/^\/api\/photo\/p-[a-f0-9]{24}\.(jpg|jpeg|png|webp|gif|mp4|webm|ogv|ogg|mov|mp3|wav|m4a|aac)$/i.test(s)) return s;
    return "";
  };
  var tsAdVariantFor = (ad, pageId) => {
    if (!ad || !ad.abTest || ad.abTest.enabled !== true) return "A";
    const hasB = Boolean(ad.abTest.headlineB || ad.abTest.imageB || ad.abTest.videoB);
    if (!hasB) return "A";
    if (!["store", "welcome", "partners", "auctions", "customer"].includes(String(pageId || ""))) return "A";
    return typeof tsAdPickVariant === "function" ? tsAdPickVariant(ad) : "A";
  };
  var tigerStoreAdContractor = (s2 = get()) => {
    const list = Array.isArray(s2?.roofing?.contractors) ? s2.roofing.contractors : [];
    const me = tigerStoreMe(s2);
    const id = String(s2?.staffContractorId || "");
    return list.find((c) => c && id && String(c.id) === id) || list.find((c) => c && me.email && String(c.email || "").toLowerCase() === me.email) || null;
  };
  var tigerStoreAdCustomer = (s2 = get()) => {
    const list = Array.isArray(s2?.customers) ? s2.customers : [];
    const email = String(s2?.customerSession || s2?.auth?.email || s2?.remote?.email || "").toLowerCase();
    return list.find((c) => c && email && String(c.email || "").toLowerCase() === email) || null;
  };
  var tigerStoreAdvertiser = (s2 = get()) => {
    if (s2?.role === "contractor") return tigerStoreAdContractor(s2);
    if (s2?.role === "customer") return tigerStoreAdCustomer(s2);
    return null;
  };
  var tigerStoreAdAccountById = (s2 = get(), id = "") => {
    const key = String(id || "");
    if (!key) return null;
    const contractors = Array.isArray(s2?.roofing?.contractors) ? s2.roofing.contractors : [];
    const customers = Array.isArray(s2?.customers) ? s2.customers : [];
    return contractors.find((c) => c && String(c.id) === key) || customers.find((c) => c && String(c.id) === key) || null;
  };
  var tsAdAdvertiserPremium = (s2 = get(), ad = null) => {
    const c = ad ? tigerStoreAdAccountById(s2, ad.contractorId) : null;
    return Boolean(c && typeof premiumIsActive === "function" && premiumIsActive(s2, c.email || ""));
  };
  var tigerStoreAdTier = (c) => {
    const gst = Math.round(TS_AD_TIER_PRICE * TS_AD_GST_RATE);
    const base = { active: false, paid: false, monthly: TS_AD_TIER_PRICE, gst, total: TS_AD_TIER_PRICE + gst, periodDays: TS_AD_TIER_DAYS, pagesLimit: 5, paidAt: "", expiresAt: "", source: "" };
    if (!c) return base;
    const tier = c.adTier && typeof c.adTier === "object" ? c.adTier : null;
    const customerAdvertiser = c.advertiserKind === "customer";
    if (tier) {
      if (!customerAdvertiser && !mainPartnerActive(c)) return base;
      const exp = new Date(tier.expiresAt || 0).getTime();
      if (tier.active && Number.isFinite(exp) && exp > Date.now()) return { ...base, active: true, paid: true, paidAt: String(tier.paidAt || ""), expiresAt: String(tier.expiresAt || ""), monthly: Number(tier.monthly) || TS_AD_TIER_PRICE, gst: Number(tier.gst) || gst, total: Number(tier.total) || TS_AD_TIER_PRICE + gst, source: "paid" };
      return base;
    }
    if (mainPartnerActive(c)) return { ...base, active: true, paid: false, source: "main" };
    return base;
  };
  var tigerStoreLiveAds = (s2 = get(), pageId = "") => {
    const data = tigerStoreData(s2);
    const list = Array.isArray(data.ads) ? data.ads : [];
    const now = Date.now();
    const live = list.filter((ad) => {
      if (!ad || ad.active === false) return false;
      if (ad.status === "draft" || ad.status === "in review" || ad.status === "rejected") return false;
      if (pageId && !(Array.isArray(ad.pages) && ad.pages.includes(pageId))) return false;
      const today = todayISO();
      const sch = ad.schedule && typeof ad.schedule === "object" ? ad.schedule : null;
      if (sch && sch.startDate && /^\d{4}-\d{2}-\d{2}$/.test(sch.startDate) && today < sch.startDate) return false;
      if (sch && sch.endDate && /^\d{4}-\d{2}-\d{2}$/.test(sch.endDate) && today > sch.endDate) return false;
      const exp = new Date(ad.expiresAt || 0).getTime();
      if (!Number.isFinite(exp) || exp <= now) return false;
      const c = tigerStoreAdAccountById(s2, ad.contractorId);
      return Boolean(c) && tigerStoreAdTier(c).active;
    });
    return live.sort((a, b) => Number(tsAdAdvertiserPremium(s2, b)) - Number(tsAdAdvertiserPremium(s2, a)));
  };
  var TS_AD_PAGE_PLATFORM = { store: "facebook", welcome: "instagram", partners: "facebook", auctions: "tiktok", customer: "amazon" };
  var TS_AD_SOCIAL_ICONS = {
    heart: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`,
    comment: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21 3H3a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h4v4l5-4h9a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1z"/></svg>`,
    share: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M14 5v4C7.7 9.4 4.2 13.5 3 19c2.7-3.8 6.3-5.6 11-5.6V18l8-6.5L14 5z"/></svg>`,
    bookmark: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 2h12a1 1 0 0 1 1 1v19l-7-4.2L5 22V3a1 1 0 0 1 1-1z"/></svg>`,
    globe: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm6.9 6h-2.8a15 15 0 0 0-1.4-3.6A8 8 0 0 1 18.9 8zM12 4c.8 1.2 1.5 2.6 1.9 4h-3.8c.4-1.4 1.1-2.8 1.9-4zM4.3 14a8 8 0 0 1 0-4h3.2a16 16 0 0 0 0 4H4.3zm.8 2h2.8c.3 1.3.8 2.5 1.4 3.6A8 8 0 0 1 5.1 16zm2.8-8H5.1a8 8 0 0 1 4.2-3.6A15 15 0 0 0 7.9 8zM12 20c-.8-1.2-1.5-2.6-1.9-4h3.8c-.4 1.4-1.1 2.8-1.9 4zm2.3-6H9.7a14 14 0 0 1 0-4h4.6a14 14 0 0 1 0 4zm.4 5.6c.6-1.1 1.1-2.3 1.4-3.6h2.8a8 8 0 0 1-4.2 3.6zM16.5 14a16 16 0 0 0 0-4h3.2a8 8 0 0 1 0 4h-3.2z"/></svg>`,
    play: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 5v14l11-7L8 5z"/></svg>`,
    music: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 18V5l10-2v13M9 9l10-2M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm10-2a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"/></svg>`
  };
  /* Ads use the look of the platform they sit on: a Facebook feed post, an
     Instagram post, a TikTok For You video or an Amazon Sponsored product. */
  var tigerStoreAdCardHtml = (ad, pageId = "", { compact = false, platform = "facebook" } = {}) => {
    const font = tsAdFont(ad.font);
    const bg = tsAdColor(ad.bg, TS_AD_DEFAULT_COLORS.bg);
    const ink = tsAdColor(ad.ink, TS_AD_DEFAULT_COLORS.ink);
    const accent = tsAdColor(ad.accent, TS_AD_DEFAULT_COLORS.accent);
    const contrast = tsAdContrast(accent);
    const plat = ["facebook", "instagram", "tiktok", "amazon"].includes(platform) ? platform : "facebook";
    const business = String(ad.business || "Local partner");
    const premiumAd = typeof tsAdAdvertiserPremium === "function" ? tsAdAdvertiserPremium(get(), ad) : false;
    const initial = business.trim().charAt(0).toUpperCase() || "T";
    const variant = tsAdVariantFor(ad, pageId);
    const ab = ad.abTest && typeof ad.abTest === "object" ? ad.abTest : {};
    const useB = variant === "B";
    const headline = String(useB && ab.headlineB ? ab.headlineB : (ad.headline || ""));
    const text = String(ad.text || "");
    const cta = String(ad.cta || "Visit our partner page");
    const href = ad.advertiserKind === "customer" ? "#/tiger-store" : `#/main-partner/${esc(ad.contractorId || "")}`;
    const pages = Array.isArray(ad.pages) ? ad.pages : [];
    const expires = ad.expiresAt ? fmtDate(String(ad.expiresAt).slice(0, 10), true) : "";
    const imageSrc = useB && ab.imageB ? ab.imageB : (ad.image || "");
    const videoSrc = useB && ab.videoB ? ab.videoB : (ad.video || "");
    const posterSrc = useB ? (ab.videoPosterB || ab.imageB || ad.videoPoster || ad.image || "") : (ad.videoPoster || ad.image || "");
    const img = imageSrc ? `<img class="ts-ad-img" src="${esc(imageSrc)}" alt="${esc(business)} advertisement picture" loading="lazy" decoding="async">` : "";
    const video = videoSrc ? `<video class="ts-ad-video" controls playsinline preload="metadata"${posterSrc ? ` poster="${esc(posterSrc)}"` : ""} src="${esc(videoSrc)}" aria-label="${esc(business)} advertisement video"></video>` : "";
    const audio = ad.audio ? `<audio class="ts-ad-audio" controls preload="metadata" src="${esc(ad.audio)}" aria-label="${esc(business)} advertisement audio"></audio>` : "";
    const brandStyle = `background:${accent};color:${contrast}`;
    const avatar = `<span class="ts-ad-avatar" style="background:${bg};color:${ink}">${esc(initial)}</span>`;
    const foot = `<div class="ts-ad-foot">Ad runs on ${pages.length} page${pages.length === 1 ? "" : "s"}${expires ? ` · until ${esc(expires)}` : ""} · $2,500/month partner tier${premiumAd ? ` · <b class="ts-ad-premium-tag">Tiger Premium advertiser</b>` : ""}</div>`;
    const platClass = plat === "facebook" ? "fb" : plat === "instagram" ? "ig" : plat === "tiktok" ? "tt" : "amz";
    const common = `class="ts-ad-card ts-ad-${platClass}${compact ? " compact" : ""}" data-ad-id="${esc(ad.id || "")}" data-ad-contractor="${esc(ad.contractorId || "")}" data-ad-page="${esc(pageId || "")}" data-ad-variant="${esc(variant)}" data-ad-font="${esc(font.id)}" data-ad-platform="${plat}" data-ad-bg="${esc(bg)}" data-ad-ink="${esc(ink)}" data-ad-accent="${esc(accent)}" data-ad-premium="${premiumAd ? "1" : "0"}" style="font-family:${esc(font.css)};--ad-font:${esc(font.css)}"`;
    const copy = `<div class="ts-ad-copy"><h3>${esc(headline)}</h3><p>${esc(text).replace(/\n/g, "<br>")}</p></div>`;

    if (plat === "tiktok") {
      const ttVideo = videoSrc ? `<video class="ts-ad-video ts-ad-tt-video" autoplay muted loop playsinline preload="metadata" src="${esc(videoSrc)}"${posterSrc ? ` poster="${esc(posterSrc)}"` : ""} aria-label="${esc(business)} advertisement video"></video>` : "";
      const frameMedia = videoSrc
        ? `${ttVideo}${imageSrc ? `<img class="ts-ad-img ts-ad-tt-photo" src="${esc(imageSrc)}" alt="${esc(business)} advertisement picture" loading="lazy" decoding="async">` : ""}`
        : imageSrc ? img : `<div class="ts-ad-placeholder">${TS_AD_SOCIAL_ICONS.play}<span>Video ad</span></div>`;
      return `<article ${common}>
        <div class="ts-ad-tt-frame">
          <div class="ts-ad-tt-media">${frameMedia}</div>
          <div class="ts-ad-tt-top"><span>Following</span><b>For You</b><span class="ts-ad-tt-search">Search</span></div>
          <div class="ts-ad-tt-rail">
            <span class="ts-ad-tt-action"><i class="ts-ad-tt-heart">${TS_AD_SOCIAL_ICONS.heart}</i><b>12.4K</b></span>
            <span class="ts-ad-tt-action"><i>${TS_AD_SOCIAL_ICONS.comment}</i><b>318</b></span>
            <span class="ts-ad-tt-action"><i>${TS_AD_SOCIAL_ICONS.bookmark}</i><b>1,020</b></span>
            <span class="ts-ad-tt-action"><i>${TS_AD_SOCIAL_ICONS.share}</i><b>Share</b></span>
            <span class="ts-ad-tt-disc">${posterSrc ? `<img src="${esc(posterSrc)}" alt="" loading="lazy" decoding="async">` : TS_AD_SOCIAL_ICONS.music}</span>
          </div>
          <div class="ts-ad-tt-bottom">
            <div class="ts-ad-tt-user"><b>@${esc(business.toLowerCase().replace(/[^a-z0-9]+/g, ""))}</b><span class="ts-ad-sponsored">Sponsored</span></div>
            ${copy}
            <a class="ts-ad-cta" href="${href}" style="${brandStyle}">${esc(cta)}</a>
            <div class="ts-ad-tt-music">${TS_AD_SOCIAL_ICONS.music}<span>Original audio · ${esc(business)}</span></div>
            ${audio ? `<div class="ts-ad-tt-audio">${audio}</div>` : ""}
          </div>
        </div>
        ${foot}
      </article>`;
    }

    if (plat === "amazon") {
      return `<article ${common}>
        <div class="ts-ad-amz-top"><span class="ts-ad-amz-sponsored">Sponsored</span><span class="ts-ad-dots">···</span></div>
        <div class="ts-ad-amz-body">
          <div class="ts-ad-amz-media">${imageSrc ? img : ""}${videoSrc ? video : ""}${!imageSrc && !videoSrc ? `<div class="ts-ad-placeholder">${icon("card")}<span>Product picture</span></div>` : ""}</div>
          <div class="ts-ad-amz-info">
            <div class="ts-ad-amz-brand"><span class="ts-ad-avatar ts-ad-amz-avatar" style="background:${bg};color:${ink}">${esc(initial)}</span><b>${esc(business)}</b></div>
            ${copy}
            <div class="ts-ad-amz-stars"><span class="ts-ad-amz-star">★★★★★</span><b>4.6</b><span class="ts-ad-amz-reviews">(214)</span><span class="ts-ad-amz-bought">200+ bought this month</span></div>
            <div class="ts-ad-amz-promo">Tiger Striped partner pick</div>
            <a class="ts-ad-cta ts-ad-amz-cta" href="${href}" style="${brandStyle}">${esc(cta)}</a>
            ${audio ? `<div class="ts-ad-amz-audio">${audio}</div>` : ""}
          </div>
        </div>
        ${foot}
      </article>`;
    }

    if (plat === "instagram") {
      return `<article ${common}>
        <div class="ts-ad-ig-head">
          <span class="ts-ad-ig-ring">${avatar}</span>
          <div class="ts-ad-who"><b>${esc(business)}</b><span>Sponsored</span></div>
          <span class="ts-ad-dots">···</span>
        </div>
        <div class="ts-ad-ig-media">${videoSrc ? video : ""}${imageSrc ? img : ""}${!imageSrc && !videoSrc ? `<div class="ts-ad-placeholder">${icon("camera")}<span>Your picture or video</span></div>` : ""}</div>
        <div class="ts-ad-ig-actions">
          <span>${TS_AD_SOCIAL_ICONS.heart}</span><span>${TS_AD_SOCIAL_ICONS.comment}</span><span>${TS_AD_SOCIAL_ICONS.share}</span><span class="ts-ad-ig-save">${TS_AD_SOCIAL_ICONS.bookmark}</span>
        </div>
        <div class="ts-ad-ig-likes">1,284 likes</div>
        <div class="ts-ad-ig-caption"><b>${esc(business)}</b><span class="ts-ad-sponsored">Sponsored</span></div>
        ${copy}
        <div class="ts-ad-ig-link"><a class="ts-ad-cta" href="${href}" style="${brandStyle}">${esc(cta)}</a></div>
        ${audio ? `<div class="ts-ad-ig-audio">${audio}</div>` : ""}
        ${foot}
      </article>`;
    }

    /* Facebook feed post is the default card on the store and partner pages. */
    return `<article ${common}>
      <div class="ts-ad-fb-head">
        ${avatar}
        <div class="ts-ad-who"><b>${esc(business)}</b><span>Sponsored · ${TS_AD_SOCIAL_ICONS.globe}</span></div>
        <span class="ts-ad-dots">···</span>
      </div>
      ${copy}
      <div class="ts-ad-fb-media">${videoSrc ? video : ""}${imageSrc ? img : ""}${!imageSrc && !videoSrc ? `<div class="ts-ad-placeholder">${icon("camera")}<span>Your picture or video</span></div>` : ""}${audio ? `<div class="ts-ad-fb-audio">${audio}</div>` : ""}</div>
      <div class="ts-ad-fb-link">
        <div class="ts-ad-fb-linkcopy"><span>${esc(business)}</span><b>${esc(headline)}</b></div>
        <a class="ts-ad-cta" href="${href}" style="${brandStyle}">${esc(cta)}</a>
      </div>
      <div class="ts-ad-fb-actions">
        <span>${TS_AD_SOCIAL_ICONS.heart}Like</span>
        <span>${TS_AD_SOCIAL_ICONS.comment}Comment</span>
        <span>${TS_AD_SOCIAL_ICONS.share}Share</span>
      </div>
      ${foot}
    </article>`;
  };
  var tigerStoreAdBanner = (nav) => {
    const page = TS_AD_PAGES.find((p) => p.nav === String(nav || ""));
    if (!page || page.id === "store") return "";
    const ads = tigerStoreLiveAds(get(), page.id);
    if (!ads.length) return "";
    return `<div class="ts-ad-shell" data-ad-shell-page="${esc(page.id)}">${ads.slice(0, 2).map((ad) => tigerStoreAdCardHtml(ad, page.id, { compact: true, platform: TS_AD_PAGE_PLATFORM[page.id] || "facebook" })).join("")}</div>`;
  };
  var tigerStoreMarketingHtml = (s2 = get()) => {
    const ads = tigerStoreLiveAds(s2, "store");
    return `<div class="card mb18 ts-store-marketing" id="tiger-store-marketing" data-ad-count="${ads.length}" data-ad-pages="store,welcome,partners,auctions,customer">
      <div class="card-head"><h3>${icon("star")}Partner marketing space</h3><div class="right flex gap8 wrap">${ads.length ? badge(`${ads.length} live ad${ads.length === 1 ? "" : "s"}`, "viking") : badge("Advertise here", "tiger")}<a class="btn xs ghost" href="#/advertising" id="ts-marketing-advertise-link">${icon("plus")}Advertise here</a></div></div>
      <div class="small muted">Local partners in the $2,500 a month tier show their advertisement here and on four more Tiger Striped pages. Ads run for 365 days.</div>
      ${ads.length ? `<div class="ts-marketing-grid">${ads.map((ad) => tigerStoreAdCardHtml(ad, "store")).join("")}</div>` : `<div class="ts-marketing-empty" id="ts-marketing-empty"><div><b>Your advertisement can be here.</b><div class="tiny dim">Choose the $2,500 a month partner tier, upload your picture, video or audio, write your ad and pick your font and colours. It runs on five pages for 365 days.</div></div><a class="btn sm primary" href="#/advertising">${icon("star")}Open advertising</a></div>`}
    </div>`;
  };
  var tigerStoreBestsellers = (items, orders, limit = 4) => {
    const active = (Array.isArray(items) ? items : []).filter((i) => i && i.active !== false);
    const units = new Map();
    (Array.isArray(orders) ? orders : []).forEach((o) => {
      if (!o || String(o.status || "") === "Returned") return;
      const id = String(o.itemId || "");
      if (!id) return;
      units.set(id, (units.get(id) || 0) + Math.max(1, Number(o.qty) || 1));
    });
    const sold = active.map((item) => ({ item, units: units.get(String(item.id)) || 0 })).filter((r) => r.units > 0).sort((a, b) => b.units - a.units || String(a.item.name || "").localeCompare(String(b.item.name || ""))).slice(0, limit);
    const soldIds = new Set(sold.map((r) => String(r.item.id)));
    const fill = active.filter((item) => !soldIds.has(String(item.id))).slice(0, Math.max(0, limit - sold.length)).map((item) => ({ item, units: 0 }));
    return { rows: [...sold, ...fill], basedOnSales: sold.length > 0 };
  };
  var tigerStoreBestsellersHtml = (data, active) => {
    const best = tigerStoreBestsellers(data.items, data.orders, 4);
    if (!best.rows.length) return "";
    return `<div class="card mb18 ts-bestsellers" id="tiger-store-bestsellers" data-bestsellers="${best.rows.length}" data-bestsellers-sales="${best.basedOnSales ? "1" : "0"}">
      <div class="card-head"><h3>${icon("star")}Bestsellers</h3><div class="right flex gap8 wrap">${badge(best.basedOnSales ? "Most sold items" : "Top picks", "tiger")}<span class="tiny dim">Ranked by units sold · returned orders do not count</span></div></div>
      <div class="ts-best-grid">${best.rows.map((row, i) => {
        const cash = tigerStoreCash(row.item.price);
        return `<article class="ts-best-card" data-bestseller-item="${esc(row.item.id)}" data-bestseller-rank="${i + 1}" data-bestseller-units="${row.units}">
          <div class="ts-best-rank">#${i + 1}</div>
          ${row.item.photo ? `<img class="ts-best-photo" src="${esc(row.item.photo)}" alt="${esc(row.item.name || "Bestseller")}" loading="lazy" decoding="async">` : `<span class="ts-store-ico">${icon(tigerStoreCatIcon(row.item.category))}</span>`}
          <b class="ts-best-name">${esc(row.item.name || "Item")}</b>
          <div class="tiny dim">${row.units > 0 ? `${numFmt(row.units)} sold` : "Top pick"} · ${esc(row.item.category || "Other")}</div>
          <div class="ts-best-price">${cash ? money(cash) : "See price"}</div>
          <button class="btn xs primary" type="button" data-ts-jump="${esc(row.item.id)}">${icon("search")}See item</button>
        </article>`;
      }).join("")}</div>
    </div>`;
  };
  var tigerStoreTodayDeals = (items) => TS_STORE_DEALS.map((deal) => ({ ...deal, item: (Array.isArray(items) ? items : []).find((i) => i && i.active !== false && String(i.id) === String(deal.itemId)) })).filter((d) => d.item);
  var tigerStoreTodayDealsHtml = (items) => {
    const deals = tigerStoreTodayDeals(items);
    if (!deals.length) return "";
    return `<div class="card mb18 ts-today-deals" id="tiger-store-today-deals" data-today-deals="${deals.length}" data-deal-day="${todayISO()}">
      <div class="card-head"><h3>${icon("card")}Today's deals</h3><div class="right flex gap8 wrap">${badge("Ends today", "warn")}<span class="tiny dim">Bundle discounts come off dollar orders at checkout</span></div></div>
      <div class="ts-deal-grid">${deals.map((d) => `<article class="ts-deal-card" data-today-deal="${esc(d.id)}" data-today-item="${esc(d.itemId)}" data-deal-save="${d.save}">
        ${d.item.photo ? `<img class="ts-deal-photo" src="${esc(d.item.photo)}" alt="${esc(d.item.name || "Deal item")}" loading="lazy" decoding="async">` : `<span class="ts-store-ico">${icon(tigerStoreCatIcon(d.item.category))}</span>`}
        <div class="ts-deal-copy"><b>${esc(d.label)}</b><div class="tiny dim">${esc(d.item.name)} · save ${money(d.save)} for every ${d.need} · ends at midnight</div><button class="btn xs primary" type="button" data-ts-jump="${esc(d.itemId)}">${icon("card")}Shop today's deal</button></div>
      </article>`).join("")}</div>
    </div>`;
  };
  document.addEventListener("click", (e) => {
    const jump = e.target && e.target.closest ? e.target.closest("[data-ts-jump]") : null;
    if (!jump) return;
    const id = String(jump.getAttribute("data-ts-jump") || "");
    const card = [...document.querySelectorAll("[data-store-item]")].find((el) => el.dataset.storeItem === id);
    if (!card) return;
    card.scrollIntoView({ behavior: "smooth", block: "center" });
    card.classList.add("ts-flash");
    setTimeout(() => card.classList.remove("ts-flash"), 1600);
  });


  /* ---------- Enterprise store controls: audit, readiness and backup ---------- */
  var tigerStoreAuditRows = (s2 = get()) => {
    const list = Array.isArray(s2?.audit) ? s2.audit : [];
    return list.filter((a) => a && /store|gift card|advertis|back-in-stock/i.test(String(a.action || ""))).map((a) => ({
      ref: String(a.ref || a.id || ""),
      at: String(a.at || ""),
      actor: String(a.actor || "System"),
      role: String(a.actorRole || ""),
      action: String(a.action || "Action recorded"),
      subject: String(a.subject || ""),
      outcome: String(a.outcome || "")
    })).sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
  };
  var tigerStoreGovernance = (s2 = get()) => {
    const data = tigerStoreData(s2);
    const items = Array.isArray(data.items) ? data.items : [];
    const active = items.filter((item) => item && item.active !== false);
    const priced = active.filter((item) => Boolean(tigerStoreCash(item.price) && tigerStoreXp(item.xp)));
    const counted = active.filter((item) => tigerStoreStock(item.stock) !== null);
    const low = tigerStoreLowStock(items);
    const soldOut = active.filter((item) => tigerStoreStock(item.stock) !== null && tigerStoreStock(item.stock) <= 0);
    const orders = Array.isArray(data.orders) ? data.orders : [];
    const openOrders = orders.filter((o) => o && o.status !== "Returned" && o.status !== "Mailed");
    const unpaidOrders = orders.filter((o) => o && o.pay !== "xp" && Number(o.amountDue) > 0 && !o.paidAt && o.status !== "Returned");
    const audit = tigerStoreAuditRows(s2);
    const checks = [
      { key: "prices", ok: active.length > 0 && priced.length === active.length, label: "Prices set on every active item", detail: `${priced.length} of ${active.length} active item${active.length === 1 ? "" : "s"} have both a dollar price and an XP price` },
      { key: "stock", ok: active.length > 0 && counted.length === active.length, label: "Stock counted on every active item", detail: `${counted.length} of ${active.length} active item${active.length === 1 ? "" : "s"} have a stock count` },
      { key: "low", ok: low.length === 0, label: "No low or sold-out stock waiting", detail: low.length ? `${low.length} item${low.length === 1 ? "" : "s"} at or below low-stock level${soldOut.length ? ` · ${soldOut.length} sold out` : ""}` : "All active items are above their low-stock level" },
      { key: "orders", ok: openOrders.length === 0 && unpaidOrders.length === 0, label: "Orders checked: no open mail or unpaid work", detail: `${openOrders.length} to mail · ${unpaidOrders.length} awaiting payment` },
      { key: "audit", ok: audit.length > 0, label: "Audit trail is recording store actions", detail: `${audit.length} store and advertising audit line${audit.length === 1 ? "" : "s"} on file` },
      { key: "exports", ok: true, label: "Exports and backup are available", detail: "Orders, stock, customers, audit trail and a full store backup file" }
    ];
    const passed = checks.filter((c) => c.ok).length;
    const score = checks.length ? Math.round((passed / checks.length) * 100) : 100;
    return { checks, passed, score, active: active.length, priced: priced.length, counted: counted.length, low: low.length, soldOut: soldOut.length, openOrders: openOrders.length, unpaidOrders: unpaidOrders.length, audit };
  };
  var tigerStoreGovernanceHtml = (s2 = get()) => {
    const g = tigerStoreGovernance(s2);
    const ready = g.score >= 83;
    const recent = g.audit.slice(0, 8);
    return `<div class="card mt18 ts-gov" id="tiger-store-governance" data-score="${g.score}" data-checks="${g.checks.length}" data-checks-passed="${g.passed}" data-active-items="${g.active}" data-low-stock="${g.low}" data-open-orders="${g.openOrders}" data-unpaid-orders="${g.unpaidOrders}" data-audit-count="${g.audit.length}">
      <div class="card-head"><h3>${icon("shield")}Enterprise controls · store governance</h3><div class="right flex gap8 wrap">${badge(`${g.score}% ready`, ready ? "ok" : "warn")}${badge("Administrator only", "muted")}</div></div>
      <div class="small muted">A live readiness check of the store. Fix any watch item, then export the audit trail or download a full backup before a change.</div>
      <div class="grid g4 ts-gov-tiles mt12">
        <div class="ts-gov-tile"><div class="tiny dim">Catalogue priced</div><b>${g.active ? Math.round((g.priced / g.active) * 100) : 100}%</b><span class="tiny dim">${g.priced} of ${g.active} active items</span></div>
        <div class="ts-gov-tile"><div class="tiny dim">Stock counted</div><b>${g.active ? Math.round((g.counted / g.active) * 100) : 100}%</b><span class="tiny dim">${g.counted} of ${g.active} active items</span></div>
        <div class="ts-gov-tile"><div class="tiny dim">Orders to action</div><b>${g.openOrders + g.unpaidOrders}</b><span class="tiny dim">${g.openOrders} to mail · ${g.unpaidOrders} unpaid</span></div>
        <div class="ts-gov-tile"><div class="tiny dim">Audit lines</div><b>${g.audit.length}</b><span class="tiny dim">store + advertising changes</span></div>
      </div>
      <div class="ts-gov-checks mt12">
        ${g.checks.map((c) => `<div class="ts-gov-check ${c.ok ? "ok" : "warn"}" data-gov-check="${esc(c.key)}" data-ok="${c.ok ? "1" : "0"}"><span class="ts-gov-mark">${icon(c.ok ? "check" : "alert")}</span><div><b>${esc(c.label)}</b><div class="tiny dim">${esc(c.detail)}</div></div>${badge(c.ok ? "Pass" : "Watch", c.ok ? "ok" : "warn")}</div>`).join("")}
      </div>
      <div class="between wrap gap8 mt14">
        <div><b>Recent store &amp; advertising audit trail</b><div class="tiny dim">Newest first. Every price, stock, order, gift card, advertising and export action is recorded.</div></div>
        <div class="btn-row">
          <button class="btn sm ghost" type="button" data-action="tiger-store-export-audit" id="ts-export-audit">${icon("shield")}Export audit trail</button>
          <button class="btn sm ghost" type="button" data-action="tiger-store-export-backup" id="ts-export-backup">${icon("bill")}Download store backup</button>
        </div>
      </div>
      ${recent.length ? `<div class="tbl-wrap mt10"><table class="tbl compact" id="ts-governance-audit-table" data-rows="${recent.length}"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Details</th></tr></thead><tbody>
        ${recent.map((a) => `<tr data-audit-ref="${esc(a.ref)}"><td class="small nowrap">${esc(a.at ? fmtDate(a.at) : "")}<div class="tiny dim">${esc(a.ref)}</div></td><td class="small">${esc(a.actor)}${a.role ? `<div class="tiny dim">${esc(a.role)}</div>` : ""}</td><td class="small"><b>${esc(a.action)}</b></td><td class="small">${esc(a.outcome)}</td></tr>`).join("")}
      </tbody></table></div>` : `<div class="small muted mt10" id="ts-governance-audit-empty">No store audit lines yet. Save an item, take an order or change a discount to see the trail here.</div>`}
      <div class="ts-gov-policy tiny dim mt12"><b>Access policy:</b> Administrator manages catalogue, stock, orders, discounts, credits, reports, exports and backup. Signed-in partners, crews and customers can shop and track their own orders. Guests can read public pages only. Audit lines cannot be edited from this screen.</div>
    </div>`;
  };

  var tsPayReturn = null;
  function tigerStoreReadPayReturn() {
    const raw = String(typeof location !== "undefined" ? location.hash || "" : "");
    const m = raw.match(/[?&]([^#]*)/);
    if (!m) return null;
    const params = new URLSearchParams(m[1]);
    const paid = params.get("storepaid");
    const cancel = params.get("storecancel");
    if (!paid && !cancel) return null;
    return paid ? { kind: "paid", provider: paid } : { kind: "cancel", provider: cancel };
  }
  function tigerStorePage() {
    const s2 = get();
    const payReturn = tigerStoreReadPayReturn() || tsPayReturn;
    if (tigerStoreReadPayReturn()) {
      tsPayReturn = payReturn;
      try { history.replaceState(null, "", "#/tiger-store"); } catch {}
    }
    const data = tigerStoreData(s2);
    const spender = xpSpender(s2);
    const canManage = s2.role === "admin";
    const guest = Boolean(s2.auth?.signedOut || !s2.auth?.onboarded);
    const me = tigerStoreMe(s2);
    tigerStoreFetchPayStatus().then(() => tigerStorePaintPayStatus());
    const active = data.items.filter((item) => item && item.active !== false).sort((a, b) => data.items.indexOf(a) - data.items.indexOf(b));
    const categories = [...new Set(active.map((item) => item.category || "Other"))].sort((a, b) => {
      const ia = TS_STORE_CATEGORIES.indexOf(a);
      const ib = TS_STORE_CATEGORIES.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
    const orders = data.orders.filter((o) => o && (canManage || String(o.buyerEmail || "").toLowerCase() === me.email)).sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
    const storeSpent = spender ? (s2.roofing?.xpSpend || []).filter((row) => row && row.area === "store" && row.kind === spender.kind && row.partnerId === spender.partnerId && (spender.kind !== "crew" || String(row.crew || "") === String(spender.crew || "")) && !row.undoneAt).reduce((sum, row) => sum + (Number(row.cost) || 0), 0) : 0;
    const storeEarnRows = spender ? xpEarnHistoryFor(spender.kind, spender.partnerId, spender.crew) : [];
    const lines = tigerStoreCartLines(s2);
    const cart = tigerStoreCartTotals(s2, lines);
    const missing = tigerStoreMissingPriceItems(s2);
    const ui = tsStoreUi;
    ui.sort = tsStoreSortId(ui.sort);
    ui.q = String(ui.q || "").slice(0, 80);
    const uiCat = ui.cat === "All" || categories.includes(ui.cat) ? ui.cat : "All";
    ui.cat = uiCat;
    const visible = active.filter((item) => tigerStoreMatches(item, ui.q, uiCat));
    const sortedMode = ui.sort !== "featured";
    const sections = [];
    if (!sortedMode) {
      categories.forEach((cat) => {
        const list2 = visible.filter((item) => (item.category || "Other") === cat);
        if (list2.length) sections.push({ cat, title: cat, list: list2 });
      });
    } else if (visible.length) {
      const list2 = visible.slice().sort((a, b) => tsStoreSortCompare(a, b, ui.sort));
      sections.push({ cat: uiCat === "All" ? "Sorted" : uiCat, title: uiCat === "All" ? "All items" : uiCat, list: list2 });
    }
    const catCount = (cat) => active.filter((item) => (item.category || "Other") === cat).length;
    const lowStock = tigerStoreLowStock(data.items);
    tsStoreSummaryRange = tigerStoreSalesRangeId(tsStoreSummaryRange);
    const sales = tigerStoreSalesSummary(data.orders, tsStoreSummaryRange);
    const history = canManage ? tigerStoreStockHistory(data.items, data.orders, tigerStoreHistoryWeeks(data)) : null;
    const restock = canManage && history ? tigerStoreRestockList(history) : [];
    const restockMail = { to: tigerStoreOfficeEmail(s2), lastAt: String(data.restockEmailAt || ""), lastCount: Number(data.restockEmailCount) || 0, error: String(data.restockEmailError || "") };
    const lowMail = {
      to: tigerStoreOfficeEmail(s2),
      lastAt: String(data.lowStockEmailAt || ""),
      lastDay: String(data.lowStockEmailDay || ""),
      lastCount: Number(data.lowStockEmailCount) || 0,
      error: String(data.lowStockEmailError || ""),
      today: todayISO()
    };
    const lowSummary = { to: tigerStoreOfficeEmail(s2), lastAt: String(data.lowStockSummaryAt || ""), lastCount: Number(data.lowStockSummaryCount) || 0, error: String(data.lowStockSummaryError || "") };
    const salesCustomers = canManage ? tigerStoreSalesByCustomer(data.orders, tsStoreSummaryRange) : null;
    const monthlyReport = canManage ? tigerStoreMonthlyReportInfo(s2) : null;
    const discountCodes = canManage ? tigerStoreDiscountCodes(s2).slice().sort((a, b) => String(a.code).localeCompare(String(b.code))) : [];
    const activeDiscountCodes = discountCodes.filter((c) => c.active !== false).length;
    const orderRow = (o) => `<tr data-order-id="${esc(o.id || "")}" data-pay="${esc(o.pay || "")}" data-status="${esc(o.status || "")}" data-xp="${esc(o.xpSpent || 0)}" data-amount="${esc(o.amountDue || 0)}" data-paid="${o.paidAt ? "1" : "0"}" data-qty="${esc(o.qty || 1)}" data-payment-method="${esc(o.paymentMethod || (o.pay === "xp" ? "xp" : "delivery"))}" data-receipt="${o.receiptEmailedAt ? "1" : "0"}" data-confirmed="${o.confirmationEmailedAt ? "1" : "0"}" data-tracking="${esc(String(o.trackingNumber || "").trim())}" data-return-reason="${esc(o.returnReason || "")}" data-gift="${o.gift ? "1" : "0"}" data-gift-message="${esc(o.giftMessage || "")}" data-discount-code="${esc(o.discountCode || "")}" data-discount-save="${esc(o.discountSave || 0)}">
      <td class="small"><b>${o.qty && o.qty > 1 ? `${o.qty} \xD7 ` : ""}${esc(o.itemName || "Item")}</b><div class="tiny dim">${esc(o.id || "")} \xB7 ${esc(fmtDate(o.at))}</div></td>
      <td class="small">${esc(o.gender || "\u2014")} \xB7 ${esc(o.size || "\u2014")}</td>
      <td class="small">${esc(o.shipTo?.name || o.buyerName || "")}<div class="tiny dim">${esc([o.shipTo?.street, o.shipTo?.city, o.shipTo?.province, o.shipTo?.postal].filter(Boolean).join(", "))}</div></td>
      <td class="small">${o.pay === "xp" ? `${numFmt(o.xpSpent)} XP` : `${money(o.amountDue)}${o.paymentMethod && o.paymentMethod !== "delivery" ? ` \xB7 ${tigerStorePaymentLabel(o.paymentMethod)}` : " due"}`}<div class="tiny dim">${esc(o.payment || (o.pay === "xp" ? "XP" : "Pay on delivery"))} \xB7 Mail</div><div class="tiny dim">${o.confirmationEmailedAt ? `Confirmation emailed ${esc(fmtDate(o.confirmationEmailedAt))}` : o.confirmationEmailError ? "Confirmation email not sent" : o.pay === "xp" || o.paymentMethod === "delivery" || !o.paymentMethod ? "Confirmation email pending" : "Payment link started"}</div>${Number(o.discountSave) > 0 ? `<div class="tiny ts-order-code" data-order-code="${esc(o.discountCode || "")}">${icon("card")}Code ${esc(o.discountCode || "")}${o.discountLabel ? ` · ${esc(o.discountLabel)}` : ""} · −${money(o.discountSave)}</div>` : ""}</td>
      <td class="small">${o.status === "Returned" ? badge("Returned", "muted") : o.status === "Mailed" ? badge("Mailed", "ok") : badge("To mail", "tiger")}${o.status === "Returned" ? `<div class="tiny dim">${esc(fmtDate(o.returnedAt))}${o.returnReason ? ` \xB7 ${esc(o.returnReason)}` : ""}</div>${o.returnNote ? `<div class="tiny dim">${esc(o.returnNote)}</div>` : ""}<div class="tiny dim">${Number(o.restockedQty) > 0 ? `${numFmt(o.restockedQty)} back in stock` : "Stock not counted"}${o.mailedAt ? " \xB7 was mailed" : ""}</div>` : `${o.mailedAt ? `<div class="tiny dim">${esc(fmtDate(o.mailedAt))}</div>` : ""}${String(o.trackingNumber || "").trim() ? `<div class="tiny ts-order-track">${icon("search")}Tracking: ${esc(o.trackingNumber)}</div>` : o.status === "Mailed" ? `<div class="tiny dim">No tracking number yet</div>` : ""}`}${o.receiptEmailedAt ? `<div class="tiny dim">Receipt emailed ${esc(o.receiptEmailedTo || o.buyerEmail || "")}</div>` : ""}${o.gift ? `<div class="tiny ts-order-gift">${icon("card")}Gift${o.giftMessage ? `: ${esc(o.giftMessage)}` : ""}</div>` : ""}${canManage ? `<div class="mt4 flex gap6 wrap"><a class="btn xs ghost ts-track-link" href="${tigerStoreTrackPath(o)}" data-track-order="${esc(o.id || "")}" id="ts-track-link-${esc(o.id || "")}">${icon("search")}Track order</a><button class="btn xs ghost" type="button" data-action="tiger-store-receipt-open" data-id="${esc(o.id || "")}">${icon("mail")}Email receipt</button>${o.gift ? `<button class="btn xs ghost" type="button" data-action="tiger-store-gift-receipt" data-id="${esc(o.id || "")}">${icon("bill")}Print gift receipt</button>` : ""}${o.pay !== "xp" && Number(o.amountDue) > 0 && !o.paidAt && o.status !== "Returned" ? `<button class="btn xs primary" type="button" data-action="tiger-store-order-paid" data-id="${esc(o.id || "")}">${icon("card")}Payment received</button>` : ""}${o.paidAt ? `<span class="badge ok">Paid ${esc(fmtDate(o.paidAt))}</span>` : ""}${o.status !== "Returned" ? `<button class="btn xs ghost" type="button" data-action="tiger-store-order-mail" data-id="${esc(o.id || "")}">${icon("mail")}${o.status === "Mailed" ? (String(o.trackingNumber || "").trim() ? "Edit tracking" : "Add tracking") : "Mark mailed"}</button><button class="btn xs ghost" type="button" data-action="tiger-store-order-return-open" data-id="${esc(o.id || "")}">${icon("x")}Mark returned</button>` : ""}</div>` : `<div class="mt4 flex gap6 wrap"><a class="btn xs ghost ts-track-link" href="${tigerStoreTrackPath(o)}" data-track-order="${esc(o.id || "")}" id="ts-track-link-${esc(o.id || "")}">${icon("search")}Track order</a>${o.gift ? `<button class="btn xs ghost" type="button" data-action="tiger-store-gift-receipt" data-id="${esc(o.id || "")}">${icon("bill")}Print gift receipt</button>` : ""}${o.status !== "Returned" ? `<button class="btn xs primary" type="button" data-action="tiger-store-reorder" data-id="${esc(o.id || "")}" id="ts-reorder-${esc(o.id || "")}">${icon("card")}Reorder</button>` : ""}</div>`}</td>
    </tr>`;
    return {
      title: "Tiger Striped Store",
      eyebrow: "Tiger Striped",
      html: `
      <div class="ts-store">
      <div class="page-head">
        <div>
          <div class="flex wrap gap8 mb6">${badge("Tiger Striped Store", "tiger")}${badge("Delivered by mail", "viking")}${spender ? badge(`${numFmt(spender.available)} XP available`, "tiger") : ""}${spender ? superTokenChipHtml(spender.kind, spender.partnerId, "store-super-tokens") : ""}</div>
          <h1>Tiger Striped <span>Store</span></h1>
          <div class="lede">Tiger Striped gear, automatic watches and diamond jewelry mailed to your house. The watch and diamond prices follow current medium-to-high-end luxury brands. Pick Male or Female and your size, add items to your cart, then check out with available XP, pay on delivery, or card with Stripe or PayPal when the office connects it. Dollar orders earn 100 XP per $333.33 spent. Career XP and leaderboard rank stay the same when you spend XP.</div>
        </div>
        <div class="actions"><button class="btn ghost" type="button" data-action="tiger-store-walkthrough" id="ts-walkthrough-btn">${icon("file")}Walkthrough</button>${guest ? `<a class="btn primary" href="#/customer">${icon("user")}Create a customer account</a>` : `<button class="btn ghost" type="button" data-action="tiger-store-cart-open" id="ts-cart-page-button">${icon("card")}Cart \xB7 <span data-cart-count>${cart.count}</span></button>`}${canManage ? `<button class="btn primary" type="button" data-action="tiger-store-item-new">${icon("plus")}Add item</button>` : ""}<a class="btn ghost" href="#/xp-leaderboard">${icon("star")}XP leaderboard</a></div>
      </div>

      ${phoneDeck(visible.slice(0, 12).map((item) => {
        const sh = tigerStoreCash(item.price);
        const xpVal = tigerStoreXp(item.xp);
        const gc = tsItemGallery(item).length;
        const st = tigerStoreStock(item.stock);
        const xpText = xpVal ? `${numFmt(xpVal)} XP` : "";
        return {
          href: tigerStoreProductPath(item),
          image: esc(tsItemGallery(item)[0] || item.photo || ""),
          compact: true,
          tags: `${badge(item.category || "Other", "muted")}${gc > 1 ? badge(`${gc} photos`, "tiger") : ""}${st !== null && st <= 0 ? `<span class="ts-stock-only ts-stock-tag">${badge("Sold out", "muted")}</span>` : ""}`,
          title: esc(item.name || "Tiger Striped item"),
          sub: "Delivered by mail",
          value: sh ? money(sh) : xpText,
          valueKey: sh ? (xpText ? "cash price \xB7 or pay with XP" : "cash price") : (xpText ? "XP price only" : "Price"),
          lines: [...(sh && xpText ? [["XP price", xpText]] : []), ["Stock", st === null ? "Not counted" : st <= 0 ? "0 in stock" : `${numFmt(st)} in stock`, "ts-stock-only"]],
          cta: "View item"
        };
      }), "Swipe for the next store item", "tap View item to open")}

      ${payReturn ? `<div class="card mb18" id="store-payment-return"><div class="card-head"><h3>${icon(payReturn.kind === "paid" ? "check" : "alert")}${payReturn.kind === "paid" ? "Payment page returned" : "Payment was cancelled"}</h3>${badge(payReturn.provider === "paypal" ? "PayPal" : "Stripe card", payReturn.kind === "paid" ? "ok" : "warn")}</div><div class="small muted">${payReturn.kind === "paid" ? `The ${payReturn.provider === "paypal" ? "PayPal" : "Stripe"} payment page sent you back to the store. Your order is on file. The office checks the payment with the provider before the parcel is mailed, and the order stays marked payment started until then.` : `No payment was taken and your order stays on file as payment pending. Open your cart or contact the office to pay by e-transfer, cash on delivery or another card attempt.`}</div><div class="btn-row mt10"><a class="btn ghost sm" href="#/tiger-store-track">${icon("search")}Track your orders</a><a class="btn ghost sm" href="#/support">${icon("chat")}Support</a><button class="btn ghost sm" type="button" data-action="tiger-store-pay-return-close">${icon("x")}Close</button></div></div>` : ""}

      ${guest ? `<div class="note mb18" id="store-guest-note">${icon("user")} <b>Browsing only.</b> Everyone can look through the Tiger Striped Store. Make a customer account to add items to a cart and check out. <a class="btn xs primary" href="#/customer">Create a customer account</a></div>` : ""}

      ${active.length ? `<div class="card mb18 ts-shop-tools" id="tiger-store-tools" data-q="${esc(ui.q)}" data-cat="${esc(uiCat)}" data-sort="${esc(ui.sort)}" data-shown="${visible.length}" data-total="${active.length}">
        <div class="ts-shop-tools-row">
          <label class="field ts-shop-search" for="ts-store-search"><span>${icon("search")}Search the store</span><input type="search" id="ts-store-search" value="${esc(ui.q)}" placeholder="Search items, for example boots or tumbler" autocomplete="off"></label>
          <label class="field ts-shop-sort" for="ts-store-sort"><span>Sort by</span><select id="ts-store-sort">${tsStoreSortOptions.map((o) => `<option value="${esc(o.id)}"${ui.sort === o.id ? " selected" : ""}>${esc(o.label)}</option>`).join("")}</select></label>
        </div>
        <div class="ts-shop-cats" id="ts-store-cats" role="tablist" aria-label="Category">
          <button class="btn sm ${uiCat === "All" ? "primary" : "ghost"} ts-shop-cat" type="button" role="tab" aria-selected="${uiCat === "All"}" data-action="tiger-store-filter-cat" data-id="All" id="ts-cat-btn-All">All <b>${active.length}</b></button>
          ${categories.map((cat) => `<button class="btn sm ${uiCat === cat ? "primary" : "ghost"} ts-shop-cat" type="button" role="tab" aria-selected="${uiCat === cat}" data-action="tiger-store-filter-cat" data-id="${esc(cat)}" id="ts-cat-btn-${esc(String(cat).replace(/[^A-Za-z0-9]+/g, "-"))}">${esc(cat)} <b>${catCount(cat)}</b></button>`).join("")}
          <button class="btn sm ghost ts-shop-clear" type="button" data-action="tiger-store-filter-clear" id="ts-store-clear"${ui.q || uiCat !== "All" || ui.sort !== "featured" ? "" : " hidden"}>${icon("x")}Clear</button>
        </div>
        <div class="between wrap gap8 mt10">
          <div class="tiny dim ts-shop-count" id="ts-store-count" data-shown="${visible.length}" data-total="${active.length}">${visible.length} of ${active.length} item${active.length === 1 ? "" : "s"} shown${ui.q ? ` for \u201C${esc(ui.q)}\u201D` : ""}${uiCat !== "All" ? ` in ${esc(uiCat)}` : ""}</div>
          <button class="btn xs ghost" type="button" data-action="tiger-store-size-guide" id="ts-size-guide-btn">${icon("chart")}Size guide</button>
        </div>
      </div>` : ""}

      ${cart.count ? `<div class="card mb18 ts-cart-strip" id="tiger-store-cart-strip" data-cart-count="${cart.count}"><div class="between wrap gap10"><div><b>${cart.count} item${cart.count === 1 ? "" : "s"} in your cart</b><div class="tiny dim">${cart.xp ? `${numFmt(cart.xp)} XP` : ""}${cart.xp && cart.cash ? " + " : ""}${cart.cash ? money(cart.cash) : ""} \xB7 delivered by mail</div></div><button class="btn primary sm" type="button" data-action="tiger-store-cart-open" id="ts-cart-open-strip">${icon("card")}Open cart &amp; check out</button></div></div>` : ""}

      ${active.length ? `${sections.map((sec) => `<section class="ts-store-cat" data-store-cat="${esc(sec.cat)}" data-sort-mode="${sortedMode ? "1" : "0"}">
        <div class="ts-cat-head"><h2>${esc(sec.title)}</h2><span class="ts-cat-count">${sec.list.length} item${sec.list.length === 1 ? "" : "s"} \xB7 delivered by mail</span></div>
        <div class="grid g3 ts-store-grid">${sec.list.map((item) => tigerStoreCardHtml(item, spender, canManage)).join("")}</div>
      </section>`).join("")}<div class="card" id="ts-store-empty"${visible.length ? " hidden" : ""}>${emptyState("No items match", "Try another word or pick another category.", { icon: "search", action: "tiger-store-filter-clear", label: "Clear search and filters" })}</div>` : `<div class="card">${emptyState("The store is empty", canManage ? "Add an item to put it on the Tiger Striped Store shelf." : "The office is restocking the store. Check back soon.", canManage ? { icon: "plus", action: "tiger-store-item-new", label: "Add the first item" } : { icon: "star" })}</div>`}

      <section class="ts-store-cover-photos" id="ts-store-cover-photos" aria-label="Tiger Striped featured products">
        <figure class="ts-store-cover-photo">
          <img src="./photos/store-tiger-watch.jpg" alt="Tiger Striped black and copper wrist watch with tiger stripe dial" width="1024" height="1024" loading="eager" decoding="async">
        </figure>
        <figure class="ts-store-cover-photo">
          <img src="./photos/store-ts-cap.jpg" alt="White Tiger Striped flat-brim cap with embroidered TS tiger-stripe logo" width="1024" height="1024" loading="eager" decoding="async">
        </figure>
      </section>

      <div class="note mb18">${icon("mail")} <b>Delivered by mail.</b> Enter your house address at checkout. The parcel is mailed from the Tiger Striped store. Dollar orders earn 100 XP per $333.33 spent. Dollar orders can be paid by e-transfer or cash on delivery; card payment with Stripe or PayPal turns on when the office connects its payment keys.</div>

      <div class="note mb18 ts-store-deals" id="tiger-store-deals" data-deals="${TS_STORE_DEALS.length}">
        ${icon("card")} <b>Bundle deals.</b> ${TS_STORE_DEALS.map((d) => `<span data-deal-item="${esc(d.itemId)}">${esc(d.label)}</span>`).join(" \xB7 ")}. Deals apply to dollar orders at checkout; XP orders keep their plain XP price.
      </div>

      ${tigerStoreReviewsCard(s2)}

      ${guest ? "" : tigerStoreMarketingHtml(s2)}
      ${guest ? "" : tigerStoreAccountCreditHtml(s2)}
      ${guest ? "" : tigerStoreGiftCardsHtml(s2)}
      ${canManage ? tigerStoreAdminCreditsHtml(s2) : ""}
      ${canManage ? tigerStoreBooksLinkHtml(s2) : ""}
      ${tigerStoreTodayDealsHtml(active)}
      ${tigerStoreBestsellersHtml(data, active)}

      ${spender ? `<div class="card mb18" id="tiger-store-balance" data-xp-available="${spender.available}" data-store-spent="${storeSpent}">
        <div class="card-head"><h3>${icon("star")}Your XP at the store</h3><div class="right flex gap8 wrap">${xpTierBadgeHtml(spender.earned)}${badge(`${numFmt(spender.available)} XP available`, "tiger")}${superTokenChipHtml(spender.kind, spender.partnerId, "store-xp-super-tokens")}</div></div>
        <div class="small muted">${numFmt(spender.earned)} career XP \xB7 ${numFmt(spender.spent)} XP spent in all \xB7 ${numFmt(storeSpent)} XP spent at the Tiger Striped Store. Spending XP never lowers your career XP, tier or rank.</div>
        <div class="tiny dim mt6">Dollar orders earn ${esc(XP_TRADE_RATE_TEXT)} in whole steps.</div>
      </div>
      <div class="card mb18" id="tiger-store-earn-history">
        <div class="card-head"><h3>${icon("star")}XP earnings history</h3><div class="right">${badge(XP_TRADE_RATE_TEXT, "muted")}</div></div>
        ${storeEarnRows.length ? `<div class="xp-history-list">${xpEarnListHtml(storeEarnRows)}</div>` : `<div class="small muted">No buying or selling XP yet. Each whole $333.33 spent adds 100 XP.</div>`}
        <div class="tiny dim mt10">Each whole $333.33 spent adds 100 XP. A partial step pays nothing. Tiger Market buying and selling XP also shows here.</div>
      </div>` : ""}

      ${canManage && missing.length ? `<div class="card mt18" id="tiger-store-missing-prices" data-missing-count="${missing.length}">
        <div class="card-head"><h3>${icon("bill")}Prices the administrator still needs to set</h3><div class="right">${badge(`${missing.length} item${missing.length === 1 ? "" : "s"} waiting`, "warn")}</div></div>
        <div class="small muted">The store asks for one missing price at a time. Save a dollar price and an XP price for each item below; after each save the next item opens.</div>
        <div class="flex wrap gap6 mt10">${missing.map((item) => `<span class="pill tiny" data-missing-item="${esc(item.id)}">${esc(item.name)} \xB7 ${!tigerStoreCash(item.price) && !tigerStoreXp(item.xp) ? "$ and XP missing" : !tigerStoreCash(item.price) ? "dollar price missing" : "XP price missing"}</span>`).join("")}</div>
        <div class="mt12"><button class="btn primary" type="button" data-action="tiger-store-price-guide" id="ts-price-guide-btn">${icon("bill")}Set missing prices one at a time</button></div>
      </div>` : ""}

      ${canManage ? `<div class="card mt18" id="tiger-store-sales-summary" data-orders="${sales.orders}" data-units="${sales.units}" data-cash="${sales.cash}" data-xp="${sales.xp}" data-to-mail="${sales.toMail}" data-mailed="${sales.mailed}" data-returned="${sales.returned}" data-range="${esc(sales.range)}" data-from="${esc(sales.from)}" data-to="${esc(sales.to)}">
        <div class="card-head"><h3>${icon("chart")}Sales summary</h3><div class="right flex gap8 wrap">${badge(sales.rangeLabel, "muted")}${badge(`${sales.orders} order${sales.orders === 1 ? "" : "s"}`, "viking")}${badge(`${sales.toMail} to mail`, sales.toMail ? "tiger" : "muted")}${sales.returned ? badge(`${sales.returned} returned`, "muted") : ""}</div></div>
        <div class="ts-shop-cats ts-sales-ranges" id="ts-sales-ranges" role="tablist" aria-label="Sales date range">
          ${TIGER_STORE_SALES_RANGES.map((r) => `<button class="btn xs ${sales.range === r.id ? "primary" : "ghost"} ts-shop-cat" type="button" role="tab" aria-selected="${sales.range === r.id}" data-action="tiger-store-sales-range" data-id="${r.id}" id="ts-range-btn-${r.id}">${esc(r.label)}</button>`).join("")}
        </div>
        <div class="tiny dim ts-sales-range-note" id="ts-sales-range-note">Showing ${sales.from ? `${esc(sales.rangeLabel)}: ${esc(fmtDate(sales.from, true))} to ${esc(fmtDate(sales.to, true))}` : "all time, every order on file"}.</div>
        <div class="grid g4 ts-sales-grid mt12">
          <div class="ts-sale-tile"><div class="tiny dim">Orders</div><div class="ts-sale-num num">${numFmt(sales.orders)}</div></div>
          <div class="ts-sale-tile"><div class="tiny dim">Items sold</div><div class="ts-sale-num num">${numFmt(sales.units)}</div></div>
          <div class="ts-sale-tile"><div class="tiny dim">Dollar sales</div><div class="ts-sale-num num">${money(sales.cash)}</div></div>
          <div class="ts-sale-tile"><div class="tiny dim">XP sales</div><div class="ts-sale-num num">${numFmt(sales.xp)} XP</div></div>
        </div>
        ${sales.top.length ? `<div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Top items</th><th class="r">Units</th><th class="r">Dollars</th><th class="r">XP</th></tr></thead><tbody>${sales.top.map((row) => `<tr data-top-item="${esc(row.itemId)}"><td class="small"><b>${esc(row.name)}</b></td><td class="r num">${numFmt(row.units)}</td><td class="r num">${money(row.cash)}</td><td class="r num">${numFmt(row.xp)} XP</td></tr>`).join("")}</tbody></table></div>` : `<div class="small muted mt12" id="ts-sales-empty">${sales.range === "all" ? "No store sales yet. Orders appear here as soon as a buyer checks out." : `No store sales in this range${sales.from ? ` (${fmtDate(sales.from, true)} to ${fmtDate(sales.to, true)})` : ""}. Pick another range or All time.`}</div>`}
        <div class="tiny dim mt10" id="ts-sales-foot">Showing ${sales.from ? `${esc(sales.rangeLabel)} only` : "all time"}: ${numFmt(sales.toMail)} to mail, ${numFmt(sales.mailed)} mailed${sales.returned ? `, ${numFmt(sales.returned)} returned (not counted)` : ""}. XP orders count their XP; dollar orders count the amount paid, including store credit used. Returned orders stay in the order list and do not count as sales.</div>
      </div>` : ""}

      ${salesCustomers ? `<div class="card mt18" id="tiger-store-sales-customers" data-customers="${salesCustomers.rows.length}" data-returned="${salesCustomers.returned}" data-range="${esc(salesCustomers.range)}" data-orders="${salesCustomers.rows.reduce((sum, r) => sum + r.orders, 0)}" data-units="${salesCustomers.rows.reduce((sum, r) => sum + r.units, 0)}" data-cash="${round2(salesCustomers.rows.reduce((sum, r) => sum + r.cash, 0))}" data-xp="${round2(salesCustomers.rows.reduce((sum, r) => sum + r.xp, 0))}">
        <div class="card-head"><h3>${icon("users")}Sales by customer</h3><div class="right flex gap8 wrap">${badge(salesCustomers.rangeLabel, "muted")}${badge(`${salesCustomers.rows.length} customer${salesCustomers.rows.length === 1 ? "" : "s"}`, "viking")}${salesCustomers.returned ? badge(`${salesCustomers.returned} returned`, "muted") : ""}</div></div>
        <div class="small muted">Orders grouped by buyer account for ${salesCustomers.from ? `${esc(salesCustomers.rangeLabel)} (${esc(fmtDate(salesCustomers.from, true))} to ${esc(fmtDate(salesCustomers.to, true))})` : "all time"}. It follows the date range picked in Sales summary above. Returned orders stay with the customer and do not count as sales.</div>
        ${salesCustomers.rows.length ? `<div class="tbl-wrap mt12"><table class="tbl compact" id="ts-customers-table"><thead><tr><th>Customer</th><th>Email</th><th class="r">Orders</th><th class="r">Items</th><th class="r">Dollars</th><th class="r">XP</th><th class="r">Returned</th></tr></thead><tbody>${salesCustomers.rows.map((row) => `<tr data-customer-row="${esc(row.key)}" data-orders="${row.orders}" data-units="${row.units}" data-cash="${row.cash}" data-xp="${row.xp}" data-returned="${row.returned}"><td class="small"><b>${esc(row.name)}</b>${row.role ? `<div class="tiny dim">${esc(row.role === "contractor" || row.role === "partner" ? "Partner" : row.role === "worker" || row.role === "crew" ? "Crew" : row.role)}</div>` : ""}</td><td class="small">${row.email ? esc(row.email) : `<span class="tiny dim">No email on file</span>`}</td><td class="r num">${numFmt(row.orders)}</td><td class="r num">${numFmt(row.units)}</td><td class="r num">${money(row.cash)}</td><td class="r num">${numFmt(row.xp)} XP</td><td class="r num">${row.returned ? numFmt(row.returned) : `<span class="tiny dim">0</span>`}</td></tr>`).join("")}</tbody></table></div>` : `<div class="small muted mt12" id="ts-customers-empty">No store sales in this range yet. Customers appear here after an order is placed.</div>`}
        <div class="tiny dim mt10" id="ts-customers-foot">Showing ${salesCustomers.rows.length} customer${salesCustomers.rows.length === 1 ? "" : "s"} for ${salesCustomers.from ? `${esc(salesCustomers.rangeLabel)} only` : "all time"}: ${numFmt(salesCustomers.rows.reduce((sum, r) => sum + r.orders, 0))} orders, ${numFmt(salesCustomers.rows.reduce((sum, r) => sum + r.units, 0))} items, ${money(round2(salesCustomers.rows.reduce((sum, r) => sum + r.cash, 0)))}${salesCustomers.returned ? `, ${numFmt(salesCustomers.returned)} returned (not counted)` : ""}.</div>
      </div>` : ""}

      ${canManage ? `<details class="card fold ts-stock-fold" id="tiger-store-stock" data-low-count="${lowStock.length}" data-restock-count="${restock.length}" data-mail-to="${esc(lowMail.to)}">
        <summary id="ts-stock-toggle"><h3>${icon("alert")}Store stock</h3><div class="right flex gap8 wrap">${lowStock.length ? badge(`${lowStock.length} low`, "warn") : badge("Stock is fine", "ok")}${restock.length ? badge(`${restock.length} to order`, "warn") : badge("Nothing to order", "ok")}</div></summary>
        <div class="fold-body">
              <div class="card ts-stock-panel" id="tiger-store-low-stock" data-low-count="${lowStock.length}" data-mail-to="${esc(lowMail.to)}" data-mail-last="${esc(lowMail.lastAt)}" data-mail-day="${esc(lowMail.lastDay)}" data-mail-count="${lowMail.lastCount}">
        <div class="card-head"><h3>${icon("alert")}Low stock alert</h3><div class="right">${lowStock.length ? badge(`${lowStock.length} item${lowStock.length === 1 ? "" : "s"} need stock`, "warn") : badge("Stock is fine", "ok")}</div></div>
        ${lowStock.length ? `<div class="col gap8">${lowStock.map((item) => { const st = tigerStoreStock(item.stock); const sentToday = String(item.lowStockEmailDay || "") === lowMail.today; const level = tigerStoreLowLevel(item); return `<div class="ts-low-row" data-low-item="${esc(item.id)}" data-low-stock="${st}" data-low-level="${level}" data-low-mail-day="${esc(item.lowStockEmailDay || "")}" data-low-mail-at="${esc(item.lowStockEmailAt || "")}"><div><b>${esc(item.name)}</b><div class="tiny dim">${esc(item.category || "Other")} \xB7 ${st <= 0 ? "Sold out" : `${st} left`} \xB7 low level ${level}</div><div class="tiny dim ts-low-mail">${icon("mail")} ${item.lowStockEmailAt ? `${sentToday ? "Emailed today" : `Last emailed ${esc(fmtDate(item.lowStockEmailAt))}`} to ${esc(item.lowStockEmailTo || lowMail.to)}` : "Not emailed yet"}${item.lowStockEmailError ? ` \xB7 last try failed (${esc(item.lowStockEmailError)})` : ""}</div></div><div class="btn-row"><button class="btn xs ghost" type="button" data-action="tiger-store-low-stock-item-email" data-id="${esc(item.id)}">${icon("mail")}Email this item</button><button class="btn xs primary" type="button" data-action="tiger-store-item-edit" data-id="${esc(item.id)}">${icon("plus")}Restock</button></div></div>`; }).join("")}</div>` : `<div class="small muted">No low-stock items. An item shows here when its stock count is 3 or less. Set a stock count in Edit item.</div>`}
        <div class="between wrap gap8 mt10">
          <div class="tiny dim" id="ts-low-stock-mail-note">${icon("mail")} One email per item to <b>${esc(lowMail.to)}</b> \xB7 ${lowMail.lastAt ? (lowMail.lastDay === lowMail.today ? `sent today (${esc(fmtDate(lowMail.lastAt))})` : `last sent ${esc(fmtDate(lowMail.lastAt))}`) : "not sent yet"}${lowMail.error ? ` \xB7 last try failed (${esc(lowMail.error)})` : ""}</div>
          <div class="btn-row"><button class="btn xs ghost" type="button" data-action="tiger-store-low-stock-summary-email" id="ts-low-stock-summary-btn">${icon("mail")}Email low-stock summary</button><button class="btn xs ghost" type="button" data-action="tiger-store-low-stock-email" id="ts-low-stock-email-btn">${icon("mail")}Email all low-stock items now</button></div>
        </div>
        <div class="tiny dim mt6" id="ts-low-stock-summary-note">${icon("mail")} One summary email lists every low or sold-out item: ${lowSummary.lastAt ? `${lowSummary.lastCount} item${lowSummary.lastCount === 1 ? "" : "s"} sent ${esc(fmtDate(lowSummary.lastAt))} to ${esc(lowSummary.to)}` : "not sent yet"}${lowSummary.error ? ` \xB7 last try failed (${esc(lowSummary.error)})` : ""}</div>
        <div class="tiny dim mt6">Low stock is at or below each item's low-stock level (3 unless the office set another level in Edit item). Sold-out items stay here until the count goes back up. Each low or sold-out item gets its own email to the office once a day, and each row has an Email this item button. The summary email puts every low item in one message.</div>
      </div>

        <div class="card ts-stock-panel" id="tiger-store-stock-history" data-weeks="${history.weeks.length}" data-week-start="${esc(history.weeks[0].from)}" data-grand="${history.grand}" data-returned-grand="${history.returnedGrand}">
        <div class="card-head"><h3>${icon("chart")}Stock history &amp; reorder points</h3><div class="right flex gap8 wrap"><label class="field ts-hist-pick" for="ts-hist-weeks"><span>Weeks shown</span><select id="ts-hist-weeks">${TS_STOCK_HISTORY_LENGTHS.map((n) => `<option value="${n}"${history.weeks.length === n ? " selected" : ""}>${n} weeks</option>`).join("")}</select></label>${badge(`Last ${history.weeks.length} weeks \xB7 ${numFmt(history.grand)} sold${history.returnedGrand ? ` \xB7 ${numFmt(history.returnedGrand)} returned` : ""}`, "viking")}</div></div>
        <div class="small muted">How many sold and how many came back in each week (Monday to Sunday) from the orders on file. Returned orders are left out of the sold count; returned units count in the week they came back. Reorder point = the number the office sets on the item, or two weeks of average sales plus 3 in reserve when it is blank. Pick 4, 8 or 12 weeks to change the history length.</div>
        <div class="tbl-wrap mt12"><table class="tbl compact ts-stock-history" id="ts-stock-history-table">
          <thead><tr><th>Item</th><th class="r">Stock</th>${history.weeks.map((w) => `<th class="r">${esc(w.short)}</th>`).join("")}<th class="r">Returns</th><th class="r">Avg / week</th><th class="r">Reorder at</th></tr></thead>
          <tbody>
            ${history.rows.map((r) => `<tr data-stock-row="${esc(r.item.id)}" data-stock="${r.stock === null ? "" : r.stock}"${history.weeks.map((_w, i) => ` data-sold-week-${i}="${r.sold[i]}"`).join("")} data-sold-total="${r.total}" data-returned="${r.returnedTotal}" data-avg="${r.avg.toFixed(1)}" data-reorder="${r.reorder === null ? "" : r.reorder}" data-reorder-custom="${r.reorderCustom ? "1" : "0"}" data-reorder-now="${r.reorder !== null && r.stock <= r.reorder ? "1" : "0"}">
              <td class="small"><b>${esc(r.item.name)}</b>${r.active ? "" : ` ${badge("Taken off", "muted")}`}${r.reorderCustom ? ` <span class="badge muted ts-reorder-custom">Reorder set by office</span>` : ""}</td>
              <td class="r num">${r.stock === null ? `<span class="tiny dim">Not counted</span>` : numFmt(r.stock)}</td>
              ${r.sold.map((n) => `<td class="r num">${n ? numFmt(n) : `<span class="tiny dim">0</span>`}</td>`).join("")}
              <td class="r num" data-returned-cell="1">${r.returnedTotal ? numFmt(r.returnedTotal) : `<span class="tiny dim">0</span>`}</td>
              <td class="r num">${r.avg.toFixed(1)}</td>
              <td class="r num">${r.reorder === null ? `<span class="tiny dim">Set stock first</span>` : r.stock <= r.reorder ? badge(`Now \xB7 ${numFmt(r.reorder)} or less`, "warn") : `${numFmt(r.reorder)} or less`}</td>
            </tr>`).join("")}
          </tbody>
          <tfoot><tr data-stock-total-row="1"><td class="small"><b>All items</b></td><td class="r num">\u2014</td>${history.totals.map((n) => `<td class="r num"><b>${numFmt(n)}</b></td>`).join("")}<td class="r num"><b>${numFmt(history.returnedGrand)}</b></td><td class="r num">${(history.grand / history.weeks.length).toFixed(1)}</td><td class="r num">\u2014</td></tr></tfoot>
        </table></div>
        <div class="tiny dim mt10">Weeks start on Monday. This week runs from ${esc(fmtDate(history.weeks[0].from))} to ${esc(fmtDate(history.weeks[0].to))}. Reorder points marked "Reorder set by office" come from Edit item; the rest are suggestions the office can change at any time.</div>
      </div>

      <div class="card ts-stock-panel" id="tiger-store-restock-list" data-restock-count="${restock.length}" data-restock-to="${esc(restockMail.to)}">
        <div class="card-head"><h3>${icon("plus")}Restock order list</h3><div class="right flex gap8 wrap">${restock.length ? badge(`${restock.length} item${restock.length === 1 ? "" : "s"} to order`, "warn") : badge("Nothing to order", "ok")}</div></div>
        <div class="small muted">Items at or below their reorder point. Suggested order covers two weeks of average sales plus the reorder point, minus stock on hand. Set a reorder point in Edit item to control when an item joins this list.</div>
        ${restock.length ? `<div class="tbl-wrap mt12"><table class="tbl compact" id="ts-restock-table"><thead><tr><th>Item</th><th>Category</th><th class="r">Stock</th><th class="r">Reorder at</th><th class="r">Avg / week</th><th class="r">Order</th></tr></thead><tbody>${restock.map((r) => `<tr data-restock-item="${esc(r.itemId)}" data-restock-qty="${r.qty}" data-restock-reorder="${r.reorder}" data-restock-custom="${r.custom ? "1" : "0"}"><td class="small"><b>${esc(r.name)}</b></td><td class="small">${esc(r.category)}</td><td class="r num">${numFmt(r.stock)}</td><td class="r num">${numFmt(r.reorder)}${r.custom ? ` ${badge("Set by office", "muted")}` : ""}</td><td class="r num">${r.avg.toFixed(1)}</td><td class="r num"><b>${numFmt(r.qty)}</b></td></tr>`).join("")}</tbody></table></div>` : `<div class="small muted mt12" id="ts-restock-empty">No items to order right now. An item joins the list when its stock count drops to its reorder point or less.</div>`}
        <div class="between wrap gap8 mt10">
          <div class="tiny dim" id="ts-restock-mail-note">${icon("mail")} ${restockMail.lastAt ? `${restockMail.lastCount} item${restockMail.lastCount === 1 ? "" : "s"} sent ${esc(fmtDate(restockMail.lastAt))} to ${esc(restockMail.to)}` : `Restock list email goes to ${esc(restockMail.to)}`}${restockMail.error ? ` \xB7 last try failed (${esc(restockMail.error)})` : ""}</div>
          <div class="btn-row"><button class="btn xs ghost" type="button" data-action="tiger-store-restock-copy" id="ts-restock-copy-btn">${icon("file")}Copy list</button><button class="btn xs primary" type="button" data-action="tiger-store-restock-email" id="ts-restock-email-btn"${restock.length ? "" : " disabled"}>${icon("mail")}Email restock list</button></div>
        </div>
        </div>
      </details>` : ""}

      ${guest ? "" : `<div class="card mt18" id="tiger-store-orders">
        <div class="card-head"><h3>${icon("mail")}${canManage ? "Store orders" : "Your store orders"}</h3><div class="right">${badge(`${orders.length} order${orders.length === 1 ? "" : "s"}`, orders.length ? "viking" : "muted")}</div></div>
        ${orders.length ? `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Item</th><th>Options</th><th>Mail to</th><th>Paid</th><th>Delivery &amp; receipt</th></tr></thead><tbody>${orders.map(orderRow).join("")}</tbody></table></div>` : `<div class="small muted">No store orders yet. Pick an item above, choose Male or Female and your size, add it to the cart, then check out with XP or dollars.</div>`}
        <div class="tiny dim mt10">Every Tiger Striped Store order is delivered by mail from the Tiger Striped section. A confirmation email goes to the account that placed the order, and the administrator can email a receipt from each order.</div>
      </div>`}

      ${canManage ? `<div class="card mt18" id="tiger-store-payments">
        <div class="card-head"><h3>${icon("card")}Card payments \xB7 Stripe and PayPal</h3><div class="right" id="ts-pay-badge">${badge(tsPayStatus.stripe || tsPayStatus.paypal ? "Card payments ready" : "Waiting for API keys", tsPayStatus.stripe || tsPayStatus.paypal ? "ok" : "muted")}</div></div>
        <div id="tiger-store-payment-status">${tigerStorePayStatusHtml()}</div>
      </div>

      <div class="card mt18" id="tiger-store-discounts" data-codes="${discountCodes.length}" data-active="${activeDiscountCodes}">
        <div class="card-head"><h3>${icon("card")}Discount codes</h3><div class="right flex gap8 wrap"><button class="btn sm primary" type="button" data-action="tiger-store-discount-new" id="ts-discount-new-btn">${icon("plus")}New discount code</button>${badge(`${activeDiscountCodes} active`, activeDiscountCodes ? "ok" : "muted")}</div></div>
        <div class="small muted">Administrator only. Codes give money off dollar orders. The buyer types the code in the cart and presses Apply code. Bundle savings come off first, then the code comes off the dollars left. XP orders keep their plain XP price.</div>
        <div class="tiny dim mt6" id="ts-discount-example">For example: <b>CREW10</b> takes 10% off, or <b>SAVE5</b> takes $5 off.</div>
        ${discountCodes.length ? `<div class="tbl-wrap mt12"><table class="tbl compact" id="ts-discounts-table"><thead><tr><th>Code</th><th>Discount</th><th>Status</th><th class="r">Times used</th><th>Last used</th><th></th></tr></thead><tbody>
          ${discountCodes.map((c) => `<tr data-discount-code="${esc(c.code)}" data-kind="${esc(c.kind)}" data-value="${esc(c.value)}" data-active="${c.active === false ? "0" : "1"}" data-uses="${Number(c.uses) || 0}">
            <td class="small"><b>${esc(c.code)}</b></td>
            <td class="small">${esc(tigerStoreDiscountCodeText(c))}</td>
            <td>${c.active === false ? badge("Turned off", "muted") : badge("Active", "ok")}</td>
            <td class="r num">${numFmt(Number(c.uses) || 0)}</td>
            <td class="small">${c.lastUsedAt ? esc(fmtDate(c.lastUsedAt)) : `<span class="tiny dim">Never</span>`}</td>
            <td class="r"><div class="btn-row"><button class="btn xs ghost" type="button" data-action="tiger-store-discount-edit" data-id="${esc(c.id)}">Edit</button><button class="btn xs ghost" type="button" data-action="tiger-store-discount-toggle" data-id="${esc(c.id)}" data-code="${esc(c.code)}">${c.active === false ? "Turn on" : "Turn off"}</button><button class="btn xs ghost" type="button" data-action="tiger-store-discount-delete" data-id="${esc(c.id)}" data-code="${esc(c.code)}">${icon("x")}Delete</button></div></td>
          </tr>`).join("")}
        </tbody></table></div>` : `<div class="small muted mt12" id="ts-discounts-empty">No discount codes yet. Press New discount code to make one, for example CREW10 for 10% off.</div>`}
      </div>

      <div class="card mt18" id="tiger-store-monthly-report" data-sent-month="${esc(monthlyReport.sentMonth)}" data-sent-id="${esc(monthlyReport.id)}">
        <div class="card-head"><h3>${icon("mail")}Monthly store report</h3><div class="right flex gap8 wrap"><button class="btn sm primary" type="button" data-action="tiger-store-monthly-report-email" id="ts-monthly-report-btn">${icon("mail")}Email monthly report</button>${badge(monthlyReport.sentThisMonth ? "Sent this month" : "Due", monthlyReport.sentThisMonth ? "ok" : "tiger")}</div></div>
        <div class="small muted">One email to the office each month with sales, top items, returns and restock needs for the month just ended. The office gets it on the first store visit of a new month. Press Email monthly report to send it now.</div>
        <div class="tiny dim mt8" id="ts-monthly-report-note">${tigerStoreMonthlyReportNoteHtml(s2)}</div>
      </div>

      <div class="card mt18" id="tiger-store-export" data-exports="3">
        <div class="card-head"><h3>${icon("bill")}Export store data</h3><div class="right flex gap8 wrap">${badge("CSV for Excel", "muted")}</div></div>
        <div class="small muted">Download your store records as spreadsheet files and open them in Excel or Google Sheets. Orders include the buyer, item, bundle savings, discount code, tracking number and delivery address. Stock history uses the weeks picked in Stock history above (last ${history.weeks.length} weeks). Sales by customer covers all time.</div>
        <div class="btn-row mt12 ts-export-row">
          <button class="btn sm primary" type="button" data-action="tiger-store-export-orders" id="ts-export-orders">${icon("bill")}Export orders</button>
          <button class="btn sm ghost" type="button" data-action="tiger-store-export-stock" id="ts-export-stock">${icon("chart")}Export stock history</button>
          <button class="btn sm ghost" type="button" data-action="tiger-store-export-customers" id="ts-export-customers">${icon("users")}Export sales by customer</button>
        </div>
        <div class="tiny dim mt8" id="ts-export-note">Each file goes to your Downloads folder with today's date in the name, like tiger-store-orders-${todayISO()}.csv. Only the office can export store data.</div>
      </div>

      ${tigerStoreGovernanceHtml(s2)}

      <div class="card mt18" id="tiger-store-admin">
        <div class="card-head"><h3>${icon("settings")}Store controls</h3><div class="right flex gap8 wrap"><button class="btn sm primary" type="button" data-action="tiger-store-item-new">${icon("plus")}Add item</button>${badge(`${data.items.filter((i) => i.active !== false).length} on the shelf`, "tiger")}</div></div>
        <div class="small muted">Administrator only. Edit the dollar price, XP price, stock count, description, store photo, and Male/Female size lists. Add a new item, or take an item off the store. Stock counts go down on each order; a blank count means not counted.</div>
        <div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Item</th><th>Category</th><th class="r">Dollar price</th><th class="r">XP price</th><th class="r">Stock</th><th>Status</th><th></th></tr></thead><tbody>
          ${data.items.map((item) => {
      const off = item.active === false;
      const stock = tigerStoreStock(item.stock);
      return `<tr data-admin-item="${esc(item.id)}" data-active="${off ? "0" : "1"}" data-price="${tigerStoreCash(item.price) || ""}" data-xp="${tigerStoreXp(item.xp) || ""}" data-stock="${stock === null ? "" : stock}" data-photo="${item.photo ? "1" : "0"}">
              <td class="small"><div class="flex gap8" style="align-items:center">${item.photo ? `<img class="ts-store-thumb" src="${esc(item.photo)}" alt="" loading="lazy" decoding="async">` : ""}<div><b>${esc(item.name)}</b><div class="tiny dim">${esc(item.id)}</div></div></div></td>
              <td class="small">${esc(item.category || "Other")}</td>
              <td class="r num">${tigerStoreCash(item.price) ? money(item.price) : `<span class="tiny dim">Not set</span>`}</td>
              <td class="r num">${tigerStoreXp(item.xp) ? `${numFmt(item.xp)} XP` : `<span class="tiny dim">Not set</span>`}</td>
              <td class="r num">${stock === null ? `<span class="tiny dim">Not counted</span>` : `${numFmt(stock)}${stock <= 0 ? ` ${badge("Sold out", "muted")}` : ""}`}</td>
              <td>${off ? badge("Taken off", "muted") : badge("On shelf", "ok")}${tigerStoreIsNew(item) ? ` <span class="badge ok ts-new-badge">New</span> ` : ""}</td>
              <td class="right"><div class="btn-row" style="justify-content:flex-end"><button class="btn xs ghost" type="button" data-action="tiger-store-item-edit" data-id="${esc(item.id)}">${icon("settings")}Edit</button><button class="btn xs ${off ? "subtle" : "ghost"}" type="button" data-action="tiger-store-item-toggle" data-id="${esc(item.id)}">${icon(off ? "plus" : "x")}${off ? "Restore" : "Take off"}</button></div></td>
            </tr>`;
    }).join("")}
        </tbody></table></div>
      </div>` : ""}
      </div>
    `
    };
  }
  var tsItemSizes = (id) => {
    const list2 = String(val(id) || "").split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
    const seen = new Set();
    return list2.filter((s) => {
      const key = s.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).slice(0, 40);
  };
  var tsItemPriceInput = (v) => {
    const raw = String(v ?? "").trim();
    if (!raw) return { ok: true, value: null };
    const n = round2(Number(raw));
    if (!Number.isFinite(n) || n < 0) return { ok: false, value: null };
    return { ok: true, value: n > 0 ? n : null };
  };
  var tsItemXpInput = (v) => {
    const raw = String(v ?? "").trim();
    if (!raw) return { ok: true, value: null };
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0 || Math.round(n) !== n) return { ok: false, value: null };
    return { ok: true, value: n > 0 ? n : null };
  };
  var tsItemStockInput = (v) => {
    const raw = String(v ?? "").trim();
    if (!raw) return { ok: true, value: null };
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0 || Math.round(n) !== n) return { ok: false, value: null };
    return { ok: true, value: n };
  };
  var tsItemLowLevelInput = (v) => {
    const raw = String(v ?? "").trim();
    if (!raw) return { ok: true, value: TS_DEFAULT_LOW_STOCK };
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 1 || n > 999 || Math.round(n) !== n) return { ok: false, value: TS_DEFAULT_LOW_STOCK };
    return { ok: true, value: n };
  };
  var tsItemReorderInput = (v) => {
    const raw = String(v ?? "").trim();
    if (!raw) return { ok: true, value: null };
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 1 || Math.round(n) !== n) return { ok: false, value: null };
    return { ok: true, value: n };
  };
  var tigerStoreModalBright = () => {
    const dialog = document.querySelector("#modal-root .modal");
    if (dialog) dialog.classList.add("ts-store-modal");
  };
  /* Monthly store report: one email to the office for the month just ended,
     with sales, top items, returns and restock needs. It goes out on the first
     office visit of a new month, and the office can send it on demand. */
  var TS_MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var tigerStoreMonthBounds = (monthKey) => {
    const parts = String(monthKey || "").split("-");
    const y = Number(parts[0]);
    const m = Number(parts[1]);
    if (!Number.isFinite(y) || !Number.isFinite(m) || m < 1 || m > 12) return null;
    const key = `${y}-${String(m).padStart(2, "0")}`;
    const lastDay = new Date(y, m, 0).getDate();
    return { key, from: `${key}-01`, to: `${key}-${String(lastDay).padStart(2, "0")}`, label: `${TS_MONTH_NAMES[m - 1]} ${y}` };
  };
  var tigerStorePrevMonthKey = () => {
    const d = /* @__PURE__ */ new Date();
    const y = d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear();
    const m = d.getMonth() === 0 ? 12 : d.getMonth();
    return `${y}-${String(m).padStart(2, "0")}`;
  };
  var tigerStoreMonthlyReport = (s2 = get(), monthKey = tigerStorePrevMonthKey()) => {
    const data = tigerStoreData(s2);
    const bounds = tigerStoreMonthBounds(monthKey) || tigerStoreMonthBounds(tigerStorePrevMonthKey());
    const orders = (Array.isArray(data.orders) ? data.orders : []).filter(Boolean);
    const inMonth = orders.filter((o) => {
      const day = isoDate(o.at);
      return Boolean(day) && day >= bounds.from && day <= bounds.to;
    });
    const active = inMonth.filter((o) => String(o.status || "") !== "Returned");
    const returnedInMonth = orders.filter((o) => {
      if (String(o.status || "") !== "Returned") return false;
      const day = isoDate(o.returnedAt || o.at);
      return Boolean(day) && day >= bounds.from && day <= bounds.to;
    });
    const sales = {
      orders: active.length,
      units: active.reduce((sum, o) => sum + Math.max(1, Number(o.qty) || 1), 0),
      cash: round2(active.reduce((sum, o) => sum + (o.pay === "xp" ? 0 : Math.max(0, Number(o.amountDue) || 0)), 0)),
      xp: active.reduce((sum, o) => sum + (o.pay === "xp" ? Math.max(0, Number(o.xpSpent) || 0) : 0), 0)
    };
    const map = /* @__PURE__ */ new Map();
    active.forEach((o) => {
      const id = String(o.itemId || o.itemName || "item");
      const row = map.get(id) || { id, name: o.itemName || "Item", category: o.category || "", units: 0, cash: 0, xp: 0 };
      row.units += Math.max(1, Number(o.qty) || 1);
      if (o.pay === "xp") row.xp += Math.max(0, Number(o.xpSpent) || 0);
      else row.cash = round2(row.cash + Math.max(0, Number(o.amountDue) || 0));
      map.set(id, row);
    });
    const top = [...map.values()].sort((a, b) => b.units - a.units || b.cash - a.cash || a.name.localeCompare(b.name)).slice(0, 5);
    const hist = tigerStoreStockHistory(data.items, data.orders, tigerStoreHistoryWeeks(data));
    const restock = tigerStoreRestockList(hist);
    const to = tigerStoreOfficeEmail(s2);
    const subject = `Tiger Striped Store monthly report - ${bounds.label}`;
    const out = ["Hello,", "", `Tiger Striped Store report for ${bounds.label} (${bounds.from} to ${bounds.to}).`, "", "SALES", `Orders: ${numFmt(sales.orders)}`, `Items sold: ${numFmt(sales.units)}`, `Dollars: ${money(sales.cash)}`, `XP spent: ${numFmt(sales.xp)} XP`, `Returned orders in ${bounds.label}: ${numFmt(returnedInMonth.length)} (not counted in sales)`, "", "TOP ITEMS"];
    if (top.length) {
      top.forEach((r, i) => {
        const moneyPart = r.cash ? `, ${money(r.cash)}` : "";
        const xpPart = r.xp ? `${r.cash ? " + " : ", "}${numFmt(r.xp)} XP` : "";
        out.push(`${i + 1}. ${r.name}${r.category ? ` (${r.category})` : ""} - ${numFmt(r.units)} sold${moneyPart}${xpPart}`);
      });
    } else {
      out.push(`No items sold in ${bounds.label}.`);
    }
    out.push("", "RETURNS");
    if (returnedInMonth.length) {
      returnedInMonth.forEach((o) => out.push(`- ${o.itemName || "Item"}${Number(o.qty) > 1 ? ` x ${o.qty}` : ""} - ${o.returnReason || "No reason given"} (${fmtDate(o.returnedAt || o.at)})`));
    } else {
      out.push(`No returns in ${bounds.label}.`);
    }
    out.push("", "RESTOCK NEEDS");
    if (restock.length) {
      restock.forEach((r) => out.push(`- ${r.name} (${r.category}) - ${r.stock} in stock, reorder at ${r.reorder}${r.custom ? " (set by office)" : ""}, order ${r.qty}`));
    } else {
      out.push("No items need restocking right now.");
    }
    out.push("", "Open the store:", `${location.origin}/#/tiger-store`, "", "Tiger Striped", "This report goes to the office once a month for the month just ended.");
    return { month: bounds.key, label: bounds.label, from: bounds.from, to: bounds.to, toEmail: to, subject, text: out.join("\n"), sales, top, returns: returnedInMonth, restock };
  };
  var tigerStoreMonthlyReportInfo = (s2 = get()) => {
    const data = tigerStoreData(s2);
    const want = tigerStorePrevMonthKey();
    const wantBounds = tigerStoreMonthBounds(want);
    const sentMonth = String(data.monthlyReportMonth || "");
    const sentBounds = sentMonth ? tigerStoreMonthBounds(sentMonth) : null;
    return {
      want,
      wantLabel: wantBounds ? wantBounds.label : want,
      sentMonth,
      sentLabel: sentBounds ? sentBounds.label : "",
      sentThisMonth: sentMonth === want && Boolean(data.monthlyReportAt),
      at: String(data.monthlyReportAt || ""),
      to: String(data.monthlyReportTo || ""),
      id: String(data.monthlyReportId || ""),
      error: String(data.monthlyReportError || ""),
      orders: Number(data.monthlyReportOrders) || 0,
      cash: Number(data.monthlyReportCash) || 0,
      returns: Number(data.monthlyReportReturns) || 0,
      restock: Number(data.monthlyReportRestock) || 0
    };
  };
  var tigerStoreMonthlyReportNoteHtml = (s2 = get()) => {
    const info = tigerStoreMonthlyReportInfo(s2);
    if (info.error) return `${icon("alert")}The last monthly report email could not be sent (${esc(info.error)}). Press Email monthly report to try again.`;
    if (!info.at || !info.sentMonth) return `No monthly report sent yet. The next report covers ${esc(info.wantLabel)}.`;
    return `${icon("mail")}Last report: <b>${esc(info.sentLabel)}</b> sent ${esc(fmtDate(info.at))} to ${esc(info.to || tigerStoreOfficeEmail(s2))} \xB7 ${numFmt(info.orders)} orders, ${money(info.cash)}, ${numFmt(info.returns)} returned, ${numFmt(info.restock)} to restock.`;
  };
  var tigerStoreSendMonthlyReport = async (s2 = get(), { quiet = false, monthKey = "" } = {}) => {
    const data = tigerStoreData(s2);
    const report = tigerStoreMonthlyReport(s2, monthKey || tigerStorePrevMonthKey());
    const sent = await deliverEmail({ to: report.toEmail, subject: report.subject, text: report.text });
    const at = (/* @__PURE__ */ new Date()).toISOString();
    if (!sent.ok) {
      data.monthlyReportError = sent.reason || "not sent";
      save();
      if (!quiet) toast("Monthly report not sent", "The report email could not be sent now. Try again in a moment.", "warn");
      return { ok: false, report, sent };
    }
    data.monthlyReportMonth = report.month;
    data.monthlyReportAt = at;
    data.monthlyReportTo = report.toEmail;
    data.monthlyReportId = String(sent.id || "");
    data.monthlyReportError = "";
    data.monthlyReportOrders = report.sales.orders;
    data.monthlyReportCash = report.sales.cash;
    data.monthlyReportReturns = report.returns.length;
    data.monthlyReportRestock = report.restock.length;
    save();
    if (!quiet) toast("Monthly report emailed", `${report.label}: ${report.sales.orders} orders, ${money(report.sales.cash)}, ${report.returns.length} returned, ${report.restock.length} to restock. Sent to ${report.toEmail}.`, "ok");
    return { ok: true, report, sent };
  };
  var tsMonthlyReportTried = "";
  var tigerStoreAutoMonthlyReport = async () => {
    const s2 = get();
    if (!s2 || s2.role !== "admin" || s2.auth?.signedOut) return false;
    const want = tigerStorePrevMonthKey();
    if (String(tigerStoreData(s2).monthlyReportMonth || "") === want) return false;
    if (tsMonthlyReportTried === want) return false;
    tsMonthlyReportTried = want;
    const res = await tigerStoreSendMonthlyReport(s2, { quiet: true, monthKey: want });
    if (res && res.ok) {
      try {
        window.dispatchEvent(new HashChangeEvent("hashchange"));
      } catch (err) {
      }
    }
    return Boolean(res && res.ok);
  };
  /* Order tracking: one link per order group that shows status and tracking
     number. The buyer gets the link in order emails and the order list. The
     page is public, so a buyer can open it without signing in. */
  var tigerStoreTrackOfficeEmail = (s2 = get()) => {
    const data = tigerStoreData(s2);
    const candidates = [s2.ownerEmail, data.ownerEmail, s2.profile && s2.profile.email, s2.auth && s2.auth.email, typeof OWNER_EMAIL === "string" ? OWNER_EMAIL : ""];
    for (const c of candidates) {
      const email = String(c || "").trim();
      if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) && !/@example\.(com|org|net)$/i.test(email)) return email;
    }
    return "office@tigerstriped.ca";
  };
  function tigerStoreProductPage(param) {
    const s2 = get();
    const data = tigerStoreData(s2);
    const raw = (() => {
      try {
        return decodeURIComponent(String(param || "")).trim();
      } catch (err) {
        return String(param || "").trim();
      }
    })();
    const item = tigerStoreItemById(raw, s2);
    const backBtn = `<a class="btn ghost sm" href="#/tiger-store" id="product-back">${icon("card")}Back to the store</a>`;
    if (!item || item.active === false) {
      return {
        title: "Product not found \xB7 Tiger Striped Store",
        eyebrow: "Tiger Striped Store",
        html: `<div class="ts-store ts-product-page" id="product-detail" data-product-id="" data-found="0">
          <div class="page-head"><div><h1>Product not found</h1><div class="lede">This product is not on the Tiger Striped Store shelf right now. It may have been taken off the store or the link may be wrong.</div></div><div class="actions">${backBtn}</div></div>
          <div class="card" id="product-not-found"><div class="card-head"><h3>${icon("search")}We could not find that product</h3><div class="right">${badge("Not found", "muted")}</div></div>
            <div class="small muted">Open the store to see every item that is for sale now.</div>
            <div class="btn-row mt12"><a class="btn primary sm" href="#/tiger-store">${icon("card")}Open the store</a></div>
          </div>
        </div>`
      };
    }
    const canManage = s2.role === "admin";
    const guest = Boolean(s2.auth?.signedOut || !s2.auth?.onboarded);
    const spender = xpSpender(s2);
    const isGift = (item.category || "") === "Gift Cards";
    const cash = tigerStoreCash(item.price);
    const xp = tigerStoreXp(item.xp);
    const stock = tigerStoreStock(item.stock);
    const soldOut = stock !== null && stock <= 0;
    const isNew = tigerStoreIsNew(item);
    const deal = isGift ? null : tigerStoreDealForItem(item.id);
    const category = item.category || "Other";
    const desc = String(item.description || "").trim() || `A ${category.toLowerCase()} item from the Tiger Striped Store, delivered by mail.`;
    const gallery = tsItemGallery(item);
    const specList = tsItemSpecs(item);
    const pick = gallery.length
      ? Math.max(0, Math.min(gallery.length - 1, tsProductPhotoPick.id === String(item.id) ? tsProductPhotoPick.index : 0))
      : 0;
    const photoSrc = gallery[pick] || "";
    const photoCountHtml = gallery.length > 1
      ? `<span class="ts-product-photo-count" id="ts-product-photo-count" aria-live="polite">${pick + 1} / ${gallery.length}</span>`
      : "";
    const photoHtml = photoSrc
      ? `<button class="ts-product-photo-btn" type="button" data-action="tiger-store-photo-open" data-id="${esc(item.id)}" data-photo-index="${pick}" id="ts-product-zoom-btn" title="Zoom photo" aria-label="Zoom photo: ${esc(item.name || "Tiger Striped item")}"><img class="ts-product-photo" id="ts-product-main-photo" src="${esc(photoSrc)}" alt="${esc(item.name || "Tiger Striped item")}" loading="lazy" decoding="async"><span class="ts-photo-zoom-pill">${icon("search")}Tap to zoom</span>${photoCountHtml}</button>`
      : `<div class="ts-product-fallback">${icon(tigerStoreCatIcon(category))}</div>`;
    const galleryHtml = gallery.length > 1
      ? `<div class="ts-product-gallery" id="ts-product-gallery" data-photo-count="${gallery.length}" role="group" aria-label="Product photos">${gallery.map((src, i) => `<button class="ts-product-thumb${i === pick ? " active" : ""}" type="button" data-photo-thumb="${i}" aria-label="Show photo ${i + 1} of ${gallery.length}" aria-pressed="${i === pick ? "true" : "false"}"><img src="${esc(src)}" alt="${esc(item.name || "Tiger Striped item")} photo ${i + 1}" loading="lazy" decoding="async"></button>`).join("")}</div>`
      : "";
    const specsHtml = specList.length
      ? `<div class="ts-product-specs" id="ts-product-specs"><h3>Specs</h3><ul>${specList.map((line) => {
          const at = line.indexOf(":");
          const label = at > 0 ? line.slice(0, at).trim() : "";
          const value = at > 0 ? line.slice(at + 1).trim() : line;
          return `<li>${label ? `<b>${esc(label)}</b><span>${esc(value)}</span>` : `<span>${esc(value)}</span>`}</li>`;
        }).join("")}</ul></div>`
      : "";
    let optionsHtml = "";
    let buyHtml = "";
    if (isGift) {
      const gcAmount = tsGiftAmountFromItem(item.id) || cash || 0;
      optionsHtml = `<div class="ts-product-fact"><b>${icon("mail")}How the gift card works</b><span>We email a QR code. Scan it on a signed-in device to add the amount to Tiger Striped Store credit.</span></div>`;
      buyHtml = soldOut
        ? `<button class="btn primary" type="button" disabled id="ts-buy-gift-${esc(item.id)}">Sold out</button>`
        : `<button class="btn primary" type="button" data-action="gift-card-open" data-id="${esc(item.id)}" id="ts-buy-gift-${esc(item.id)}">${icon("card")}Buy ${money(gcAmount).replace(".00", "")} gift card</button>`;
    } else {
      const genders = tigerStoreGenders(item);
      const gender = genders[0];
      const sizes = tigerStoreSizeOptions(item, gender);
      const short = xp && spender ? Math.max(0, tsXpNetWithUpgrade(xp, spender) - Number(spender.available || 0)) : 0;
      const xpAttrs = `data-action="tiger-store-add-cart" data-id="${esc(item.id)}" data-pay="xp"`;
      const cashAttrs = `data-action="tiger-store-add-cart" data-id="${esc(item.id)}" data-pay="cash"`;
      const xpButton = !xp
        ? `<span class="tiny dim">XP price not set yet</span>`
        : !spender
          ? `<button class="btn sm subtle" type="button" disabled title="Only signed-in partners and crews can spend XP">${icon("star")}XP for partners &amp; crews</button>`
          : soldOut
            ? `<button class="btn sm subtle" type="button" disabled id="ts-add-xp-${esc(item.id)}">Sold out</button>`
            : short > 0
              ? `<button class="btn sm subtle" type="button" disabled id="ts-xp-short-${esc(item.id)}">Need ${numFmt(short)} more XP</button>`
              : `<button class="btn sm primary" type="button" ${xpAttrs} id="ts-add-xp-${esc(item.id)}">${icon("star")}Add with XP \xB7 ${numFmt(xp)} XP</button>`;
      const cashButton = !cash
        ? `<span class="tiny dim">Dollar price not set yet</span>`
        : soldOut
          ? `<button class="btn sm ghost" type="button" disabled id="ts-add-cash-${esc(item.id)}">Sold out</button>`
          : `<button class="btn sm ghost" type="button" ${cashAttrs} id="ts-add-cash-${esc(item.id)}">${icon("card")}Add for ${money(cash)}</button>`;
      optionsHtml = `<div class="ts-store-opts ts-product-opts">
          <label class="field ts-store-field" for="ts-gender-${esc(item.id)}"><span>Gender</span><select class="ts-gender" id="ts-gender-${esc(item.id)}" data-item-id="${esc(item.id)}">${genders.map((g) => `<option value="${esc(g)}">${esc(g)}</option>`).join("")}</select></label>
          <label class="field ts-store-field" for="ts-size-${esc(item.id)}"><span>Size</span><select class="ts-size" id="ts-size-${esc(item.id)}" data-item-id="${esc(item.id)}">${sizes.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join("")}</select></label>
        </div>`;
      buyHtml = `${xpButton}${cashButton}`;
    }
    if (guest) buyHtml = `<a class="btn primary" href="#/customer">${icon("user")}Create a customer account to buy</a><span class="tiny dim">Signed-in customers can add this item to a cart and check out.</span>`;
    const adminHtml = canManage
      ? `<div class="ts-store-admin-actions ts-product-admin"><button class="btn xs ghost" type="button" data-action="tiger-store-item-edit" data-id="${esc(item.id)}">${icon("settings")}Edit item</button><button class="btn xs ghost" type="button" data-action="tiger-store-item-toggle" data-id="${esc(item.id)}">${icon("x")}Take off store</button></div>`
      : "";
    const related = data.items.filter((other) => other && other.active !== false && String(other.id) !== String(item.id) && String(other.category || "Other") === String(category)).slice(0, 3);
    const relatedHtml = related.length
      ? `<section class="ts-product-related" id="product-related">
          <div class="ts-cat-head"><h2>More in ${esc(category)}</h2><span class="ts-cat-count">${related.length} item${related.length === 1 ? "" : "s"}</span></div>
          <div class="grid g3 ts-store-grid">${related.map((other) => tigerStoreCardHtml(other, spender, canManage)).join("")}</div>
        </section>`
      : "";
    return {
      title: `${item.name || "Product"} \xB7 Tiger Striped Store`,
      eyebrow: "Tiger Striped Store",
      html: `<div class="ts-store ts-product-page" id="product-detail" data-product-id="${esc(item.id)}" data-found="1">
        <div class="ts-product-top">
          <div class="tiny dim ts-product-crumbs"><a href="#/tiger-store">Tiger Striped Store</a> / ${esc(category)} / <b>${esc(item.name || "Item")}</b></div>
          ${backBtn}
        </div>
        <article class="card ts-store-item ts-product-detail" data-store-item="${esc(item.id)}" data-category="${esc(category)}" data-price="${cash || ""}" data-xp="${xp || ""}" data-stock="${stock === null ? "" : stock}" data-new="${isNew ? "1" : "0"}">
          <div class="ts-product-layout">
            <div class="ts-product-photo-col">
              <div class="ts-store-media ts-product-media">${photoHtml}</div>
              ${galleryHtml}
              ${gallery.length ? `<div class="tiny dim ts-product-photo-hint">${icon("search")}Tap the photo to zoom in. Drag to look closer.${gallery.length > 1 ? ` ${gallery.length} photos: swipe the photo on a phone or pick a thumbnail.` : ""}</div>` : ""}
            </div>
            <div class="ts-product-info">
              <div class="flex wrap gap8 mb6">${isNew ? `<span class="badge ok ts-new-badge">New</span>` : ""}${badge(category, "tiger")}${badge("Delivered by mail", "viking")}</div>
              <h1 class="ts-product-title">${esc(item.name || "Tiger Striped item")}</h1>
              <div class="ts-product-sub tiny dim">${icon(tigerStoreCatIcon(category))} ${esc(category)} \xB7 Tiger Striped Store</div>
              <p class="ts-product-desc">${esc(desc)}</p>
              ${specsHtml}
              <div class="ts-product-buybox">
                <div class="tiny dim">Price</div>
                ${tigerStorePriceHtml(item)}
                <div class="tiny dim ts-store-rate">${icon("star")}${isGift ? "Credit goes on the account that scans the emailed QR code" : `Earn ${esc(XP_TRADE_RATE_TEXT)}`}</div>
                ${deal ? `<div class="tiny ts-store-deal" data-deal-item="${esc(item.id)}">${icon("card")}Bundle deal: ${esc(deal.label)} \xB7 dollar orders</div>` : ""}
                ${tigerStoreStockHtml(item)}
                ${soldOut && !isGift ? tigerStoreBackInStockHtml(item, spender) : ""}
                ${optionsHtml}
                <div class="ts-store-buy ts-product-buy">${buyHtml}</div>
              </div>
              <div class="ts-product-facts">
                <div class="ts-product-fact"><b>${icon("mail")}Delivery</b><span>Delivered by mail to your house. Enter your address at checkout.</span></div>
                <div class="ts-product-fact"><b>${icon("card")}Payment</b><span>${isGift ? "Pay online. The gift card QR code is emailed after purchase." : "Pay with available XP or dollars. Card payment with Stripe or PayPal turns on when the office connects its payment keys."}</span></div>
              </div>
              ${adminHtml}
            </div>
          </div>
        </article>
        ${relatedHtml}
      </div>`
    };
  }
  var tigerStoreTrackPath = (order) => `#/tiger-store-track/${encodeURIComponent(String(order && (order.groupId || order.id) || ""))}`;
  var tigerStoreTrackUrl = (order) => `${location.origin}${location.pathname}${tigerStoreTrackPath(order)}`;
  var tigerStoreRoleText = (role) => role === "contractor" || role === "partner" ? "Partner" : role === "worker" || role === "crew" ? "Crew" : role === "admin" ? "Administrator" : role === "sales" ? "Sales" : role === "customer" ? "Customer" : String(role || "");
  var tsTrackLookup = { order: "", email: "", error: "" };
  var tigerStoreTrackPage = (param) => {
    const s2 = get();
    const data = tigerStoreData(s2);
    const raw = (() => {
      try {
        return decodeURIComponent(String(param || "")).trim();
      } catch (err) {
        return String(param || "").trim();
      }
    })();
    const all = (Array.isArray(data.orders) ? data.orders : []).filter(Boolean);
    const found = raw ? all.find((o) => String(o.id || "") === raw || String(o.groupId || "") === raw) : null;
    const group = found ? all.filter((o) => String(o.id || "") === String(found.id || "") || found.groupId && String(o.groupId || "") === String(found.groupId)).sort((a, b) => String(a.id || "").localeCompare(String(b.id || ""))) : [];
    const signedOut = Boolean(s2.auth && (s2.auth.signedOut || !s2.auth.onboarded));
    const office = tigerStoreTrackOfficeEmail(s2);
    const head = (sub) => `<div class="page-head"><div><div class="eyebrow">Tiger Striped Store</div><h1>Track your order</h1><div class="lede">${sub}</div></div><div class="actions">${signedOut ? `<a class="btn ghost" href="#/welcome">${icon("home")}Welcome page</a>` : `<a class="btn ghost" href="#/tiger-store">${icon("card")}Back to the store</a>`}</div></div>`;
    const lookupBits = `<div class="small muted">Lost the link? Type your order number and the email you used at checkout, then press Find order. Your order number starts with TSO- and is in your confirmation email.</div>
      <div class="grid g2 mt10">
        ${field({ label: "Order number", id: "ts-lookup-order", value: tsTrackLookup.order, placeholder: "TSO-...", required: false })}
        ${field({ label: "Email used at checkout", id: "ts-lookup-email", type: "email", value: tsTrackLookup.email, placeholder: "name@example.com", required: false })}
      </div>
      <div class="btn-row mt8"><button class="btn sm primary" type="button" data-action="tiger-store-track-lookup" id="ts-lookup-btn">${icon("search")}Find order</button></div>
      <div class="tiny warn mt6" id="ts-lookup-note"${tsTrackLookup.error ? "" : " hidden"}>${esc(tsTrackLookup.error || "")}</div>`;
    const lookupCardHtml = `<div class="card mt18 ts-lookup" id="tiger-store-lookup">
        <div class="card-head"><h3>${icon("search")}Find your order</h3><div class="right">${badge("Order lookup", "muted")}</div></div>
        ${lookupBits}
      </div>`;
    if (!raw) {
      return {
        title: "Track your order · Tiger Striped Store",
        html: `${head("Look up an order with your order number and the email used at checkout.")}
        <div class="card ts-track ts-lookup" id="tiger-store-track" data-found="0" data-lookup="1" data-orders="0">
          <div class="card-head"><h3>${icon("search")}Find your order</h3><div class="right">${badge("Order lookup", "muted")}</div></div>
          ${lookupBits}
        </div>`
      };
    }
    if (!group.length) {
      return {
        title: "Track your order · Tiger Striped Store",
        html: `${head("Open the link from your order email or look up the order below.")}
        <div class="card ts-track" id="tiger-store-track" data-found="0" data-orders="0">
          <div class="card-head"><h3>${icon("search")}Order not found</h3><div class="right">${badge("Not found", "muted")}</div></div>
          <div class="small muted">No order matches this tracking link. Check that you opened the whole link from your confirmation or receipt email, or look up the order below with your order number and email. For help, contact the office at <a href="mailto:${esc(office)}">${esc(office)}</a>.</div>
        </div>
        ${lookupCardHtml}`
      };
    }
    const o0 = group[0];
    const key = String(o0.groupId || o0.id || "");
    const statuses = group.map((o) => String(o.status || "To mail"));
    const overall = statuses.every((st) => st === "Returned") ? "Returned" : statuses.some((st) => st === "Mailed" || st === "Returned") ? "Mailed" : "To mail";
    const mailedAt = group.map((o) => o.mailedAt).filter(Boolean).sort()[0] || "";
    const returnedAt = group.map((o) => o.returnedAt).filter(Boolean).sort().reverse()[0] || "";
    const tracks = [...new Set(group.map((o) => String(o.trackingNumber || "").trim()).filter(Boolean))];
    const cash = round2(group.reduce((sum, o) => sum + (o.pay === "xp" ? 0 : Math.max(0, Number(o.amountDue) || 0)), 0));
    const xp = group.reduce((sum, o) => sum + (o.pay === "xp" ? Math.max(0, Number(o.xpSpent) || 0) : 0), 0);
    const discountSave = round2(group.reduce((sum, o) => sum + (Number(o.discountSave) || 0), 0));
    const codeRow = group.find((o) => o.discountCode && Number(o.discountSave) > 0) || null;
    const totalText = [cash > 0 ? money(cash) : "", xp > 0 ? `${numFmt(xp)} XP` : ""].filter(Boolean).join(" + ") || "No charge";
    const ship = o0.shipTo || {};
    const returnedNote = overall === "Returned" ? String((group.find((o) => o.returnReason) || {}).returnReason || "") : "";
    const stepMailed = overall !== "To mail";
    const steps = `<div class="ts-track-step done" data-step="placed"><div class="tiny dim">Step 1</div><b>Order placed</b><div class="small muted">${esc(fmtDate(o0.at))}</div><div class="tiny dim mt4">The office has your order.</div></div>
      <div class="ts-track-step${stepMailed ? " done" : " now"}" data-step="mailed"><div class="tiny dim">Step 2</div><b>${stepMailed ? "Mailed" : "To mail"}</b><div class="small muted">${mailedAt ? esc(fmtDate(mailedAt)) : "Not mailed yet"}</div><div class="tiny dim mt4">${stepMailed ? "Your parcel is on the way by post." : "The office is packing your parcel."}</div></div>
      ${overall === "Returned" ? `<div class="ts-track-step done" data-step="returned"><div class="tiny dim">Step 3</div><b>Returned</b><div class="small muted">${returnedAt ? esc(fmtDate(returnedAt)) : ""}</div><div class="tiny dim mt4">This order came back to the store${returnedNote ? `: ${esc(returnedNote)}` : ""}. Contact the office with any questions.</div></div>` : ""}`;
    const itemsRows = group.map((o) => `<tr data-track-order="${esc(o.id || "")}" data-track-status="${esc(o.status || "To mail")}"><td class="small"><b>${o.qty && o.qty > 1 ? `${o.qty} × ` : ""}${esc(o.itemName || "Item")}</b><div class="tiny dim">${esc(o.id || "")}</div></td><td class="small">${esc([o.gender, o.size].filter(Boolean).join(" · ") || "—")}</td><td class="small">${o.status === "Returned" ? badge("Returned", "muted") : o.status === "Mailed" ? badge("Mailed", "ok") : badge("To mail", "tiger")}${o.status === "Returned" && o.returnedAt ? `<div class="tiny dim">${esc(fmtDate(o.returnedAt))}</div>` : o.mailedAt ? `<div class="tiny dim">${esc(fmtDate(o.mailedAt))}</div>` : ""}</td><td class="r small"><b>${o.pay === "xp" ? `${numFmt(o.xpSpent)} XP` : money(o.amountDue)}</b>${Number(o.discountSave) > 0 ? `<div class="tiny ts-order-code ts-track-code-line">Code ${esc(o.discountCode || "")} · −${money(o.discountSave)}</div>` : ""}</td></tr>`).join("");
    const html = `${head(`Order ${esc(key)} · opened from your order email or the store.`)}
      <div class="card ts-track" id="tiger-store-track" data-found="1" data-group="${esc(key)}" data-status="${esc(overall)}" data-tracking="${esc(tracks.join(" | "))}" data-orders="${group.length}" data-total="${cash}">
        <div class="card-head"><h3>${icon("search")}Order ${esc(key)}</h3><div class="right flex gap8 wrap">${badge(overall === "Returned" ? "Returned" : overall === "Mailed" ? "Mailed" : "To mail", overall === "Mailed" ? "ok" : overall === "Returned" ? "muted" : "tiger")}${overall === "Returned" ? "" : badge(tracks.length ? "Tracking added" : "No tracking yet", tracks.length ? "ok" : "muted")}</div></div>
        <div class="ts-track-steps" id="ts-track-steps">${steps}</div>
        <div class="note ts-track-number" id="ts-track-number">${icon("search")}${tracks.length ? `<div><b>Tracking number</b>${tracks.map((t) => `<div class="ts-track-code" data-track-code="${esc(t)}">${esc(t)}</div>`).join("")}<div class="tiny dim mt4">Use this number on the postage carrier's website. The office adds it when the parcel is mailed.</div></div>` : `<div><b>No tracking number yet.</b><div class="tiny dim mt4">The office adds the tracking number when the parcel is mailed. Open this link again later to see it.</div></div>`}</div>
        <div class="tbl-wrap mt12"><table class="tbl compact" id="ts-track-items"><thead><tr><th>Item</th><th>Options</th><th>Status</th><th class="r">Total</th></tr></thead><tbody>${itemsRows}</tbody></table></div>
        <div class="mt12" id="ts-track-summary">
          ${kv("Total", esc(totalText))}
          ${discountSave > 0 && codeRow ? kv("Discount code", `${esc(codeRow.discountCode)}${codeRow.discountLabel ? ` · ${esc(codeRow.discountLabel)}` : ""} · −${money(discountSave)}`) : ""}
          ${kv("Deliver to", esc([ship.name || o0.buyerName, ship.street, ship.city, ship.province, ship.postal].filter(Boolean).join(", ")))}
          ${kv("Buyer", esc([o0.buyerName, o0.buyerEmail].filter(Boolean).join(" · ")))}
        </div>
        <div class="tiny dim mt10">Questions about this order? Contact the Tiger Striped office at <a href="mailto:${esc(office)}">${esc(office)}</a> or reply to your order email. Keep this link to check the status again. <a href="#/tiger-store-track">Look up another order</a>.</div>
      </div>`;
    return { title: `Track order ${key} · Tiger Striped Store`, html };
  };
  /* Store data export for the office: CSV files that open in Excel. */
  var tigerStoreCsvCell = (value) => {
    if (value === null || value === void 0) return "";
    let text = String(value);
    if (/^[=+@]/.test(text) || /^-(?!\d)/.test(text)) text = `'${text}`;
    if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
    return text;
  };
  var tigerStoreCsvText = (rows) => `\uFEFF${rows.map((row) => row.map(tigerStoreCsvCell).join(",")).join("\r\n")}\r\n`;
  var tigerStoreExportOrders = (s2 = get()) => {
    const data = tigerStoreData(s2);
    const orders = (Array.isArray(data.orders) ? data.orders : []).filter(Boolean).slice().sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
    const header = ["Order ID", "Order group", "Date", "Status", "Mailed date", "Returned date", "Return reason", "Tracking number", "Buyer", "Buyer email", "Buyer role", "Item ID", "Item", "Category", "Gender", "Size", "Qty", "Payment type", "Unit price", "Subtotal", "Bundle saving", "Bundle deal", "Discount code", "Discount label", "Discount saving", "Amount due", "XP spent", "Payment method", "Payment status", "Gift", "Gift message", "Ship name", "Street", "City", "Province", "Postal code", "Phone"];
    const rows = orders.map((o) => [o.id || "", o.groupId || "", o.at || "", o.status || "To mail", o.mailedAt || "", o.returnedAt || "", o.returnReason || "", o.trackingNumber || "", o.buyerName || (o.shipTo && o.shipTo.name) || "", o.buyerEmail || "", tigerStoreRoleText(o.buyerRole || o.buyerKind || ""), o.itemId || "", o.itemName || "", o.category || "", o.gender || "", o.size || "", Math.max(1, Number(o.qty) || 1), o.pay === "xp" ? "XP" : "Dollars", round2(Number(o.unitPrice) || 0), round2(Number(o.subtotal) || 0), round2(Number(o.bundleSave) || 0), o.bundleDeal || "", o.discountCode || "", o.discountLabel || "", round2(Number(o.discountSave) || 0), round2(Number(o.amountDue) || 0), Math.round(Number(o.xpSpent) || 0), o.payment || "", o.paymentStatus || "", o.gift ? "Yes" : "No", o.giftMessage || "", (o.shipTo && o.shipTo.name) || "", (o.shipTo && o.shipTo.street) || "", (o.shipTo && o.shipTo.city) || "", (o.shipTo && o.shipTo.province) || "", (o.shipTo && o.shipTo.postal) || "", (o.shipTo && o.shipTo.phone) || ""]);
    return { filename: `tiger-store-orders-${todayISO()}.csv`, rows: [header, ...rows], count: rows.length };
  };
  var tigerStoreExportStock = (s2 = get()) => {
    const data = tigerStoreData(s2);
    const hist = tigerStoreStockHistory(data.items, data.orders, tigerStoreHistoryWeeks(data));
    const header = ["Item ID", "Item", "Category", "On the store", "Stock on hand", "Reorder at", "Reorder set by office", "Avg sold per week", ...hist.weeks.map((w) => `Sold ${w.from} to ${w.to}`), "Returned units", ...hist.weeks.map((w) => `Returned ${w.from} to ${w.to}`), "Suggested order"];
    const rows = hist.rows.map((r) => [r.item.id || "", r.item.name || "", r.item.category || "", r.active ? "Yes" : "No", r.stock === null ? "" : r.stock, r.reorder === null ? "" : r.reorder, r.reorderCustom ? "Yes" : "No", round2(r.avg), ...r.sold, r.returnedTotal, ...r.back, r.suggest]);
    rows.push(["", "All items", "", "", "", "", "", "", ...hist.totals, hist.returnedGrand, ...hist.returnTotals, ""]);
    return { filename: `tiger-store-stock-history-${todayISO()}.csv`, rows: [header, ...rows], count: hist.rows.length, weeks: hist.weeks.length };
  };
  var tigerStoreExportCustomers = (s2 = get()) => {
    const data = tigerStoreData(s2);
    const out = tigerStoreSalesByCustomer(data.orders, "all");
    const header = ["Customer", "Email", "Role", "Orders", "Items", "Dollars", "XP", "Returned orders"];
    const rows = out.rows.map((r) => [r.name || "", r.email || "", tigerStoreRoleText(r.role || ""), r.orders, r.units, round2(r.cash), round2(r.xp), r.returned]);
    rows.push(["All customers", "", "", out.rows.reduce((sum, r) => sum + r.orders, 0), out.rows.reduce((sum, r) => sum + r.units, 0), round2(out.rows.reduce((sum, r) => sum + r.cash, 0)), round2(out.rows.reduce((sum, r) => sum + r.xp, 0)), out.returned]);
    return { filename: `tiger-store-customers-${todayISO()}.csv`, rows: [header, ...rows], count: out.rows.length };
  };
  var tigerStoreDownloadCsv = (built) => {
    const text = tigerStoreCsvText(built.rows);
    const blob = new Blob([text], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = built.filename;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      try {
        URL.revokeObjectURL(url);
      } catch (err) {
      }
      try {
        a.remove();
      } catch (err) {
      }
    }, 2000);
    return { filename: built.filename, bytes: blob.size };
  };
  var tigerStoreExportAudit = (s2 = get()) => {
    const rows = tigerStoreAuditRows(s2);
    const header = ["Audit ref", "Date", "Actor", "Role", "Action", "Subject", "Outcome"];
    return {
      filename: `tiger-store-audit-${todayISO()}.csv`,
      rows: [header, ...rows.map((a) => [a.ref, a.at, a.actor, a.role, a.action, a.subject, a.outcome])],
      count: rows.length
    };
  };
  var tigerStoreBackupObject = (s2 = get()) => {
    const data = tigerStoreData(s2);
    const audit = tigerStoreAuditRows(s2);
    return {
      app: "Tiger Striped Store",
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      counts: {
        items: Array.isArray(data.items) ? data.items.length : 0,
        orders: Array.isArray(data.orders) ? data.orders.length : 0,
        ads: Array.isArray(data.ads) ? data.ads.length : 0,
        adPayments: Array.isArray(data.adPayments) ? data.adPayments.length : 0,
        giftCards: Array.isArray(data.giftCards) ? data.giftCards.length : 0,
        discounts: Array.isArray(data.discountCodes) ? data.discountCodes.length : 0,
        auditLines: audit.length
      },
      tigerStore: {
        items: data.items || [],
        orders: data.orders || [],
        ads: data.ads || [],
        adPayments: data.adPayments || [],
        giftCards: data.giftCards || [],
        credits: data.credits || [],
        creditLedger: data.creditLedger || [],
        discountCodes: data.discountCodes || []
      },
      audit
    };
  };
  var tigerStoreDownloadJson = (built) => {
    const text = JSON.stringify(built.rows, null, 2);
    const blob = new Blob([text], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = built.filename;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      try { URL.revokeObjectURL(url); } catch (err) {}
      try { a.remove(); } catch (err) {}
    }, 2000);
    return { filename: built.filename, bytes: blob.size };
  };

  var tigerStoreOpenDiscountForm = (codeRow = null) => {
    const editing = Boolean(codeRow);
    openModal({
      title: editing ? `Edit code ${codeRow.code}` : "New discount code",
      subtitle: "Money off dollar orders at checkout",
      submitLabel: editing ? "Save code" : "Add code",
      action: "tiger-store-discount-save",
      body: `<input type="hidden" id="ts-disc-id" value="${esc(codeRow?.id || "")}">
        ${field({ label: "Code", id: "ts-disc-code", value: codeRow?.code || "", placeholder: "CREW10", hint: "Letters and numbers only, no spaces. Buyers type it in the cart. It is saved in capital letters." })}
        <div class="grid g2 mt12">
          <label class="field" for="ts-disc-kind"><span>Type of discount</span><select id="ts-disc-kind"><option value="percent"${codeRow?.kind === "cash" ? "" : " selected"}>Percent off</option><option value="cash"${codeRow?.kind === "cash" ? " selected" : ""}>Dollars off</option></select></label>
          ${field({ label: "Amount", id: "ts-disc-value", value: codeRow ? String(codeRow.value) : "10", placeholder: "10" })}
        </div>
        <label class="ts-gift-tick mt12" for="ts-disc-active"><input type="checkbox" id="ts-disc-active"${codeRow?.active === false ? "" : " checked"}> <b>Code is active</b></label>
        <div class="tiny dim mt4">A percent code takes a percent off the dollar total after bundle savings. A dollar code takes a set amount, up to the dollar total. XP orders do not change.</div>`
    });
    tigerStoreModalBright();
  };
  var tigerStoreOpenItemForm = (item) => {
    const editing = Boolean(item);
    const sizes = item?.sizeGroups && typeof item.sizeGroups === "object" ? item.sizeGroups : {};
    const male = Array.isArray(sizes.Male) ? sizes.Male.join(", ") : "";
    const female = Array.isArray(sizes.Female) ? sizes.Female.join(", ") : "";
    const stock = tigerStoreStock(item?.stock);
    const photo = item?.photo ? String(item.photo) : "";
    const extraPhotos = tsItemPhotos(item);
    const specs = tsItemSpecs(item);
    openModal({
      title: editing ? `Edit ${item.name}` : "Add a store item",
      subtitle: "Administrator \xB7 Tiger Striped Store",
      submitLabel: editing ? "Save item" : "Add item to store",
      action: "tiger-store-item-save",
      wide: true,
      body: `<input type="hidden" id="ts-item-id" value="${esc(item?.id || "")}">
      <div class="card mb12" style="padding:10px 12px">
        <div class="flex gap8 wrap" style="align-items:center">
          <button class="btn sm primary" type="button" id="ts-item-ai-fill" data-action="tiger-store-item-ai-fill">AI fills the text</button>
          <span class="tiny dim">Type the item name or a few notes first. AI writes the name, category, description, specs and sizes. Check it before you save.</span>
        </div>
      </div>
      <div class="grid g2">
        ${field({ label: "Item name", id: "ts-item-name", value: item?.name || "", placeholder: "Tiger striped hoodie" })}
        ${field({ label: "Category", id: "ts-item-category", type: "select", value: item?.category || "Clothing", options: TS_STORE_CATEGORIES.map((c) => ({ value: c, label: c, selected: (item?.category || "Clothing") === c })) })}
      </div>
      ${field({ label: "Description", id: "ts-item-description", type: "textarea", rows: 3, value: item?.description || "", placeholder: "What it is and how it fits.", required: false })}
      ${field({ label: "Specs", id: "ts-item-specs", type: "textarea", rows: 4, value: specs.join("\n"), placeholder: "Case: 40 mm steel\nWater resistance: 100 m", required: false, hint: "One spec per line. Write Name: value, for example Case: 40 mm steel. They show on the product page." })}
      <div class="grid g3">
        ${field({ label: "Dollar price", id: "ts-item-price", type: "number", min: "0", step: "0.01", value: item && tigerStoreCash(item.price) ? String(item.price) : "", placeholder: "Leave blank if not set", required: false, hint: "CAD. Leave blank to show that the dollar price is not set yet." })}
        ${field({ label: "XP price", id: "ts-item-xp", type: "number", min: "0", step: "1", value: item && tigerStoreXp(item.xp) ? String(item.xp) : "", placeholder: "Leave blank if not set", required: false, hint: "Whole XP only. Leave blank to turn off buying this item with XP." })}
        ${field({ label: "Stock count", id: "ts-item-stock", type: "number", min: "0", step: "1", value: stock === null ? "" : String(stock), placeholder: "Not counted", required: false, hint: "Units on hand. Each order lowers it. Blank means not counted." })}
      </div>
      <div class="grid g2">
        ${field({ label: "Reorder point", id: "ts-item-reorder", type: "number", min: "1", step: "1", value: item && Number(item.reorderPoint) >= 1 ? String(item.reorderPoint) : "", placeholder: "Use the suggestion", required: false, hint: "Order more when stock drops to this number. Leave blank to use two weeks of average sales plus 3." })}
        ${field({ label: "Low-stock level", id: "ts-item-low-level", type: "number", min: "1", step: "1", value: item && Number(item.lowStockAt) >= 1 ? String(tigerStoreLowLevel(item)) : "", placeholder: "3", required: false, hint: "Show the low stock alert and send low-stock emails when stock is at or below this number. Leave blank to use 3." })}
      </div>
      <div class="grid g2">
        ${field({ label: "Male sizes", id: "ts-item-male-sizes", type: "textarea", rows: 3, value: male, placeholder: "S, M, L, XL, XXL, 3XL", required: false, hint: "Separate each size with a comma or a new line." })}
        ${field({ label: "Female sizes", id: "ts-item-female-sizes", type: "textarea", rows: 3, value: female, placeholder: "XS, S, M, L, XL, XXL, 3XL", required: false, hint: "Separate each size with a comma or a new line." })}
      </div>
      <div class="card mt12 ts-store-photo-edit">
        <label class="field" for="ts-item-photo"><span>Cover photo</span><input type="file" id="ts-item-photo" accept="image/jpeg,image/png,image/webp,image/gif"></label>
        <div id="ts-item-photo-preview" class="mt8">${photo ? `<img class="ts-store-photo-preview" src="${esc(photo)}" alt="Store item photo" loading="lazy" decoding="async">` : `<span class="tiny dim">No photo yet.</span>`}</div>
        ${photo ? `<button class="btn xs ghost mt8" type="button" data-action="tiger-store-item-photo-clear">${icon("x")}Remove cover photo</button>` : ""}
        <input type="hidden" id="ts-item-photo-data" value="${esc(photo)}">
        <div class="tiny dim mt6">Pick the cover photo. It shows on the store card and comes first on the product page. The picture is shrunk on this device and saved with the item.</div>
        <div class="mt14" id="ts-item-more-photos">
          <label class="field" for="ts-item-photos"><span>More photos</span><input type="file" id="ts-item-photos" accept="image/jpeg,image/png,image/webp,image/gif" multiple></label>
          <div id="ts-item-photos-preview" class="mt8">${tsItemExtraPhotosPreviewHtml(extraPhotos)}</div>
          <input type="hidden" id="ts-item-photos-data" value="${esc(JSON.stringify(extraPhotos))}">
          <div class="tiny dim mt6">Add up to 4 more photos. They show as thumbnails on the product page. Use Remove to take one off.</div>
        </div>
      </div>
      <div class="note mt12">${icon("mail")} Every item is mailed to the buyer's house. Male and Female options always appear in the store dropdowns; if one size list is left blank, One size is used there.</div>`
    });
    tigerStoreModalBright();
  };
  var tigerStoreOpenPricePrompt = (item, index, total) => {
    const cash = tigerStoreCash(item.price);
    const xp = tigerStoreXp(item.xp);
    openModal({
      title: `Set the price for ${item.name}`,
      subtitle: `Missing price ${index + 1} of ${total} \xB7 Administrator`,
      submitLabel: index + 1 < total ? "Save and ask next" : "Save price",
      action: "tiger-store-price-save",
      body: `<input type="hidden" id="ts-price-item-id" value="${esc(item.id)}">
      <div class="note mb12">${icon("bill")} <b>${esc(item.name)}</b> still needs ${!cash && !xp ? "a dollar price and an XP price" : !cash ? "a dollar price" : "an XP price"}. Fill in what is missing and save; the next item opens by itself.</div>
      <div class="grid g2">
        ${field({ label: "Dollar price", id: "ts-item-price", type: "number", min: "0", step: "0.01", value: cash ? String(item.price) : "", placeholder: "e.g. 120", required: false, hint: "CAD. Leave blank if the item cannot be bought with dollars yet." })}
        ${field({ label: "XP price", id: "ts-item-xp", type: "number", min: "0", step: "1", value: xp ? String(item.xp) : "", placeholder: "e.g. 25000", required: false, hint: "Whole XP only. Leave blank if the item cannot be bought with XP yet." })}
      </div>`
    });
    tigerStoreModalBright();
  };
  var tigerStoreSizeGuideHtml = () => {
    const rows = [
      ["Shirt, polo, hoodie, sweater, jacket", "S\u20135XL \xB7 34\u201364 in chest", "XS\u20133XL \xB7 0\u201326", "Measure around the chest under the arms."],
      ["Sweat pants", "S\u20135XL \xB7 28\u201358 in waist", "XS\u20133XL \xB7 0\u201326", "Measure around the waist where pants sit."],
      ["Running shoes, skate shoes, work boots", "US 6\u201315 \xB7 half sizes", "US 5\u201312 \xB7 half sizes", "Order your normal shoe size."],
      ["Socks", "S/M\u2013XXL by US 6\u201316", "S/M\u2013XXL by US 5\u201315", "Check the shoe-size list on the item."],
      ["Hat", "XS/S\u2013XXL/3XL \xB7 20\u201326 in", "Same as men", "Measure around the head above the ears."],
      ["Beanie", "XS/S\u2013XXL/3XL \xB7 20\u201326 in", "Same as men", "Pick your head size on the item."],
      ["Work gloves, cut-resistant gloves", "S\u2013XXL", "S\u2013XXL", "Measure around the palm of the hand."],
      ["Hi-vis vest", "S\u20133XL", "XS\u20133XL", "Wear it over a shirt or jacket."],
      ["Safety glasses, knee pads, hard hat, ear plugs", "One size (adjustable)", "One size (adjustable)", "One size fits most adults."],
      ["Necklace, chain, ring, bracelet", "Sizes in inches and ring sizes", "Sizes in inches and ring sizes", "Pick the size on the item list."],
      ["Shoelaces", "27\u201372 in \xB7 69\u2013183 cm", "Same as men", "Match the length to your boots."]
    ];
    return `<div class="tbl-wrap"><table class="tbl compact ts-size-guide" id="ts-size-guide-table"><thead><tr><th>Item</th><th>Men / unisex</th><th>Women</th><th>How to pick</th></tr></thead><tbody>${rows.map((r) => `<tr data-guide-row="${esc(r[0])}"><td class="small"><b>${esc(r[0])}</b></td><td class="small">${esc(r[1])}</td><td class="small">${esc(r[2])}</td><td class="small">${esc(r[3])}</td></tr>`).join("")}</tbody></table></div>`;
  };
  var tigerStoreOpenSizeGuide = () => {
    openModal({
      title: "Size guide",
      subtitle: "Tiger Striped Store sizes for tops, bottoms, footwear, headwear, gloves and safety gear",
      submitLabel: "Got it",
      hideCancel: true,
      action: "tiger-store-size-guide-close",
      body: `<div class="note mb12">${icon("chart")} Pick Male or Female on each item card, then choose your size. The size list on the item is the final word. When in doubt between two sizes on tops, pick the larger one.</div>${tigerStoreSizeGuideHtml()}<div class="tiny dim mt10">Every item card lists its own sizes. This guide is a quick summary only.</div>`
    });
    tigerStoreModalBright();
  };
  var tigerStoreOpenReturnPrompt = (order) => {
    const ship = order.shipTo || {};
    const qty = Math.max(1, Number(order.qty) || 1);
    openModal({
      title: `Mark ${order.itemName} returned`,
      subtitle: `${order.id} \xB7 ${qty > 1 ? `${qty} \xD7 ` : ""}${order.itemName} \xB7 ${order.pay === "xp" ? `${numFmt(order.xpSpent)} XP` : money(order.amountDue)}`,
      submitLabel: "Mark returned",
      action: "tiger-store-order-return-save",
      body: `<input type="hidden" id="ts-return-order-id" value="${esc(order.id)}">
      <div class="note mb12">${icon("x")} ${order.stockCountedAtSale === true ? `Marking this order returned puts ${qty > 1 ? `${qty} items` : "the item"} back on the store shelf.` : "Stock was not counted when this order was placed, so marking it returned will not change the stock count."} A returned order is taken out of the sales summary. Store credit used on the order goes back to the account. A recorded cash payment is refunded from store cash in the books. XP spent on the order is not returned here.</div>
      ${field({ label: "Reason for the return", id: "ts-return-reason", type: "select", options: [{ value: "", label: "Pick a reason" }, ...tigerStoreReturnReasons.map((r) => ({ value: r, label: r }))], required: true })}
      ${field({ label: "Note (optional)", id: "ts-return-note", type: "textarea", rows: 2, value: "", placeholder: "For example: too small or damaged in the mail", required: false })}
      <div class="tiny dim mt8">Buyer: ${esc(order.buyerName || ship.name || "buyer")}${ship.street ? ` \xB7 ${esc(ship.street)}` : ""}</div>`
    });
    tigerStoreModalBright();
  };
  var tigerStoreOpenMailPrompt = (order) => {
    const mailed = order.status === "Mailed";
    const ship = order.shipTo || {};
    openModal({
      title: mailed ? `Tracking for ${order.itemName}` : `Mark ${order.itemName} mailed`,
      subtitle: `${order.id} \xB7 ${order.qty > 1 ? `${order.qty} \xD7 ` : ""}${order.itemName} \xB7 Mail to ${ship.name || order.buyerName || "buyer"}`,
      submitLabel: mailed ? "Save tracking" : "Mark mailed",
      action: "tiger-store-order-mail-save",
      body: `<input type="hidden" id="ts-mail-order-id" value="${esc(order.id)}">
      <div class="note mb12">${icon("mail")} ${mailed ? "Update the tracking number for this parcel. The buyer sees the new number on their order." : "Saving marks this order mailed. The buyer sees Mailed and the tracking number on their order."}</div>
      ${field({ label: "Tracking number (optional)", id: "ts-track-number", value: order.trackingNumber || "", placeholder: "e.g. 1Z999AA10123456784", required: false, hint: "Type the number from the postage receipt. Leave it blank to mark the order mailed without a tracking number." })}
      <div class="tiny dim mt8">Mail to: ${esc([ship.name, ship.street, ship.city, ship.province, ship.postal].filter(Boolean).join(", "))}</div>`
    });
    tigerStoreModalBright();
  };
  /* Saved addresses: a buyer saves a mailing address at checkout and picks it again next time. */
  var tigerStoreSavedAddresses = (s2 = get(), email = "") => {
    const data = tigerStoreData(s2);
    if (!Array.isArray(data.savedAddresses)) data.savedAddresses = [];
    const who = String(email || tigerStoreMe(s2).email || "").trim().toLowerCase();
    return data.savedAddresses.filter((row) => row && String(row.email || "").toLowerCase() === who).sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
  };
  var tigerStoreSavedAddressById = (id, s2 = get(), email = "") => tigerStoreSavedAddresses(s2, email).find((row) => String(row.id) === String(id || "")) || null;
  var tigerStoreSaveAddress = (s2, ship, email, label = "") => {
    const data = tigerStoreData(s2);
    if (!Array.isArray(data.savedAddresses)) data.savedAddresses = [];
    const who = String(email || tigerStoreMe(s2).email || "").trim().toLowerCase();
    if (!who || !ship || !String(ship.street || "").trim()) return null;
    const clean = { name: String(ship.name || "").trim().slice(0, 80), street: String(ship.street || "").trim().slice(0, 120), city: String(ship.city || "").trim().slice(0, 80), province: String(ship.province || "Alberta").trim().slice(0, 40), postal: String(ship.postal || "").trim().slice(0, 20), phone: String(ship.phone || "").trim().slice(0, 40) };
    const at = (/* @__PURE__ */ new Date()).toISOString();
    const same = data.savedAddresses.find((row) => String(row.email || "").toLowerCase() === who && row.name === clean.name && row.street === clean.street && row.city === clean.city && row.province === clean.province && row.postal === clean.postal);
    if (same) {
      Object.assign(same, clean, { label: String(label || same.label || "").trim().slice(0, 40), at });
      return same;
    }
    const row = { id: uid("TSA"), email: who, label: String(label || "").trim().slice(0, 40), ...clean, at };
    data.savedAddresses.push(row);
    const mine = data.savedAddresses.filter((a) => String(a.email || "").toLowerCase() === who).sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
    if (mine.length > 10) {
      const drop = new Set(mine.slice(10).map((a) => a.id));
      data.savedAddresses = data.savedAddresses.filter((a) => !drop.has(a.id));
    }
    return row;
  };
  var tigerStoreOpenCart = () => {
    const s2 = get();
    const lines = tigerStoreCartLines(s2);
    if (!lines.length) return toast("Your cart is empty", "Pick an item, choose Male or Female and your size, then add it to the cart.", "info");
    const me = tigerStoreMe(s2);
    const spender = xpSpender(s2);
    tsCartUseCredit = true;
    tsCartSuperUpgrade = false;
    const totals = tigerStoreCartTotals(s2, lines);
    const savedAddresses = tigerStoreSavedAddresses(s2);
    const prefill = savedAddresses[0] || null;
    const hasCash = totals.cash > 0;
    const superTokens = spender ? superUpgradeTokens(spender.kind, spender.partnerId) : 0;
    const hasXpLines = lines.some((l) => l.pay === "xp" && tigerStoreItemById(l.itemId, s2));
    const enoughXp = !totals.xp || (spender && spender.available >= totals.xp);
    const lineHtml = lines.map((line, i) => {
      const item = tigerStoreItemById(line.itemId, s2);
      const qty = tsLineQty(line);
      const key = tsLineKey(line.itemId, line.gender, line.size, line.pay);
      const bad = !item || item.active === false;
      const price = item ? (line.pay === "xp" ? tigerStoreXp(item.xp) : tigerStoreCash(item.price)) : null;
      const lineText = bad ? "No longer on the store shelf" : !price ? "Price not set" : line.pay === "xp" ? `${numFmt(price * qty)} XP` : money(price * qty);
      return `<div class="ts-cart-line" data-cart-line="${esc(key)}" data-line-qty="${qty}" data-line-pay="${esc(line.pay || "cash")}">
        ${item?.photo ? `<img class="ts-store-thumb" src="${esc(item.photo)}" alt="" loading="lazy" decoding="async">` : ""}
        <div class="ts-cart-line-main"><b>${esc(item?.name || line.itemId || "Item")}</b><div class="tiny dim">${esc([line.gender, line.size].filter(Boolean).join(" \xB7 "))} \xB7 ${line.pay === "xp" ? "XP" : "Dollars"}</div>
          <div class="btn-row mt6"><button class="btn xs ghost" type="button" data-action="tiger-store-cart-dec" data-id="${esc(key)}" aria-label="One less">\u2212</button><span class="ts-cart-qty">${qty}</span><button class="btn xs ghost" type="button" data-action="tiger-store-cart-inc" data-id="${esc(key)}" aria-label="One more">+</button><button class="btn xs ghost" type="button" data-action="tiger-store-cart-remove" data-id="${esc(key)}">${icon("x")}Remove</button></div>
        </div>
        <div class="ts-cart-line-price">${lineText}</div>
      </div>`;
    }).join("");
    openModal({
      title: "Your cart",
      subtitle: `${totals.count} item${totals.count === 1 ? "" : "s"} \xB7 Delivered by mail`,
      submitLabel: tigerStoreCartSubmitLabel(totals),
      action: "tiger-store-cart-checkout",
      wide: true,
      body: `<div class="ts-cart-lines" id="ts-cart-lines">${lineHtml}</div>
      ${tigerStoreCartTotalsHtml(s2, totals, spender)}
      ${hasXpLines && superTokens > 0 ? `<div class="card mt12 ts-gift ts-credit-use" id="ts-xp-super-box" data-super-tokens="${superTokens}"><label class="ts-gift-tick" for="ts-use-xp-super"><input type="checkbox" id="ts-use-xp-super"${totals.xpSuper ? " checked" : ""}> <b>Super XP upgrade \xB7 add 1 super token (${numFmt(SUPER_TOKEN_XP)} Super XP) to take 10% off the XP total</b></label><div class="tiny dim mt4">You have ${superTokensWord(superTokens)} to upgrade with. One super token covers the whole XP part of this order.</div></div>` : ""}
      ${hasCash ? tigerStoreCartDiscountHtml(totals) : ""}
      ${hasCash && totals.creditAvailable > 0 ? `<div class="card mt12 ts-gift ts-credit-use" id="ts-credit-use-box" data-credit-available="${totals.creditAvailable}"><label class="ts-gift-tick" for="ts-use-credit"><input type="checkbox" id="ts-use-credit"${totals.creditApplied > 0 ? " checked" : ""}> <b>Use my ${money(totals.creditAvailable)} store credit</b></label><div class="tiny dim mt4 ts-credit-note">${esc(me.email)} \xB7 ${totals.creditApplied > 0 ? `Using ${money(totals.creditApplied)} on this order` : "Not using store credit on this order"}.</div></div>` : ""}
      ${totals.deals.length ? `<div class="tiny ts-cart-deals" id="ts-cart-deals">${totals.deals.map((d) => `<span data-cart-deal="${esc(d.id)}">${icon("card")}${esc(d.label)}${d.pairs > 1 ? ` \xD7 ${d.pairs}` : ""}</span>`).join(" ")}</div>` : ""}
      ${totals.xp && !spender ? `<div class="note mt12">${icon("star")} XP items in the cart need a partner, crew or sales associate sign-in. Remove them or sign in to use XP.</div>` : totals.xp && !enoughXp ? `<div class="note mt12">${icon("star")} You need ${numFmt(totals.xp - spender.available)} more XP for the XP items in this cart.</div>` : ""}
      ${hasCash ? `<div class="mt12"><label class="field" for="ts-cart-pay"><span>How to pay the dollar total</span>${tigerStorePaySelectHtml()}</label><div class="tiny dim mt4" id="ts-cart-pay-note">${tsPayStatus.stripe || tsPayStatus.paypal ? "Card payments are ready. Pick how to pay; Stripe or PayPal opens its secure page." : "Card payments are not set up yet. Pay by e-transfer or cash on delivery."}</div></div>` : ""}
      ${savedAddresses.length ? `<div class="card mt12 ts-gift ts-saved-addr" id="ts-saved-address-box">
        <label class="field" for="ts-saved-address"><span>${icon("home")}Saved addresses</span><select id="ts-saved-address"><option value="">Type a new address</option>${savedAddresses.map((a) => `<option value="${esc(a.id)}"${prefill && a.id === prefill.id ? " selected" : ""}>${esc(`${a.label ? `${a.label} — ` : ""}${a.name}, ${a.street}, ${a.city}`)}</option>`).join("")}</select></label>
        <div class="tiny dim mt4">Your newest saved address fills the fields below. Pick another one, or type a new address.</div>
      </div>` : ""}
      <div class="grid g2 mt12">
        ${field({ label: "Full name", id: "ts-ship-name", value: prefill?.name || me.name || "", placeholder: "Name for the parcel" })}
        ${field({ label: "Phone (optional)", id: "ts-ship-phone", type: "tel", value: prefill?.phone || "", placeholder: "403-555-0100", required: false })}
      </div>
      ${field({ label: "Street address", id: "ts-ship-street", value: prefill?.street || "", placeholder: "123 Tiger Way" })}
      <div class="grid g2">
        ${field({ label: "City", id: "ts-ship-city", value: prefill?.city || "", placeholder: "Calgary" })}
        ${field({ label: "Province", id: "ts-ship-province", value: prefill?.province || "Alberta", placeholder: "Alberta" })}
      </div>
      ${field({ label: "Postal code", id: "ts-ship-postal", value: prefill?.postal || "", placeholder: "T2P 2M5" })}
      <div class="mt12" id="ts-delivery-method-box">
        <label class="field" for="ts-ship-method"><span>${icon("truck")}Delivery method</span>
          <select id="ts-ship-method">
            <option value="mail">Mail by Canada Post</option>
            <option value="tool_delivery">Tool Delivery Driver · same city only · flat $100 + GST $5 = $105 · driver gets $80, Tiger Striped keeps $20</option>
          </select>
        </label>
        <div class="tiny dim mt4">Tool Delivery Driver works only when the delivery city matches Tiger Striped's receiving city (Calgary). The flat $105 delivery is a separate Tool Delivery job and does not change the item total. Pick mail for any other city.</div>
      </div>
      <div class="mt12" id="ts-save-address-box">
        <label class="ts-gift-tick" for="ts-save-address-tick"><input type="checkbox" id="ts-save-address-tick"> <b>Save this address for next time</b></label>
        <div class="tiny dim mt4">Saved addresses sit on this account only. Pick a saved address here the next time you order.</div>
        <div class="mt8" id="ts-save-address-wrap" hidden>
          ${field({ label: "Address label (optional)", id: "ts-save-address-name", value: "", placeholder: "Home or Office", required: false, hint: "Short name for this address, like Home or Office." })}
        </div>
      </div>
      <div class="card mt12 ts-gift" id="ts-gift-box" data-gift="0">
        <label class="ts-gift-tick" for="ts-gift-tick"><input type="checkbox" id="ts-gift-tick"> <b>Send as a gift</b></label>
        <div class="tiny dim mt4">The confirmation email and the receipt show the gift note and message. Good for the sales desk and partners.</div>
        <div class="mt8" id="ts-gift-msg-wrap" hidden>
          ${field({ label: "Gift message (optional)", id: "ts-gift-message", value: "", placeholder: "Happy holidays from the crew!", required: false, hint: "Short message printed on the receipt. Up to 140 characters." })}
        </div>
      </div>
      <div class="note mt12">${icon("mail")} ${totals.xp ? `This spends ${numFmt(totals.xp)} XP from ${numFmt(spender?.available || 0)} available. Career XP, tier and rank stay the same. Store orders cannot be undone. ` : ""}${hasCash ? `Dollar items are recorded for the office and earn ${XP_TRADE_RATE_TEXT} in whole steps${spender ? ` (${numFmt(xpTradeReward(totals.cash))} XP for this cart)` : ""}. ${tsPayStatus.stripe || tsPayStatus.paypal ? "Stripe or PayPal takes you to a secure payment page when chosen." : "Pay by e-transfer or cash on delivery; card payment turns on when the office connects Stripe or PayPal."} ` : ""}A confirmation email goes to ${esc(me.email || "your account email")}. The parcel is mailed to the address above.</div>`
    });
    tigerStoreModalBright();
    tigerStoreFetchPayStatus().then(() => tigerStorePaintPayStatus());
  };
  /* Emails sent from the store: the order confirmation to the buyer, and a
     receipt the administrator sends from the order list. */
  var tigerStoreEmailText = (orders, receipt = false) => {
    const o0 = orders[0] || {};
    const out = [receipt ? "Tiger Striped Store receipt" : "Thank you for your Tiger Striped Store order.", ""];
    orders.forEach((o) => {
      const qty = Math.max(1, Number(o.qty) || 1);
      out.push(`${qty} \xD7 ${o.itemName || "Item"} \xB7 ${o.gender || ""} \xB7 ${o.size || ""}`);
      out.push(`  ${tigerStoreOrderPaySummary(o)}`);
    });
    const creditUsed = round2(orders.reduce((sum, o) => sum + (Number(o.creditUsed) || 0), 0));
    if (creditUsed > 5e-3) out.push(`Store credit applied: ${money(creditUsed)}`);
    const codeOrders = orders.filter((o) => o && o.discountCode && Number(o.discountSave) > 0);
    if (codeOrders.length) {
      const codeName = codeOrders[0].discountCode;
      const codeLabel = (codeOrders.find((o) => o.discountLabel) || {}).discountLabel || "";
      const codeSave = round2(codeOrders.reduce((sum, o) => sum + (Number(o.discountSave) || 0), 0));
      out.push(`Discount code: ${codeName}${codeLabel ? ` \xB7 ${codeLabel}` : ""} \xB7 \u2212${money(codeSave)}`);
    }
    const giftOrder = orders.find((o) => o && o.gift) || null;
    if (giftOrder) {
      out.push("", "Gift: Yes");
      if (giftOrder.giftMessage) out.push(`Gift message: ${giftOrder.giftMessage}`);
    }
    const s = o0.shipTo || {};
    out.push("", `Order: ${orders.map((o) => o.id).join(", ")}`);
    out.push(`Track this order: ${tigerStoreTrackUrl(o0)}`);
    out.push(`${o0.delivery === "Tool Delivery Driver" ? "Deliver by Tool Delivery Driver to" : "Deliver by mail to"}: ${[s.name || o0.buyerName || "", s.street || "", s.city || "", s.province || "", s.postal || ""].filter(Boolean).join(", ")}`);
    if (o0.tdRequestId) out.push(`Tool Delivery job: ${o0.tdRequestId} · flat $100 + GST $5 = $105 · Tiger Striped keeps $20, driver gets $80`);
    if (o0.trackingNumber) out.push(`Tracking number: ${o0.trackingNumber}`);
    if (o0.buyerEmail) out.push(`Account email: ${o0.buyerEmail}`);
    if (receipt) {
      out.push(`Payment: ${tigerStoreOrderPaySummary(o0)}`);
      out.push(`Delivery status: ${o0.status || "To mail"}${o0.mailedAt ? ` (mailed ${fmtDate(o0.mailedAt)})` : ""}`);
      out.push("Keep this email as your Tiger Striped Store receipt.");
    } else {
      out.push("The parcel is mailed from the Tiger Striped store to the address above. Keep this email as your order confirmation.");
    }
    out.push("", "Tiger Striped");
    return out.join("\n");
  };
  var tigerStoreEmailOrders = async (orders, kind, toOverride = "") => {
    const list = (Array.isArray(orders) ? orders : []).filter(Boolean);
    if (!list.length) return { ok: false, reason: "no-order" };
    const to = String(toOverride || list[0].buyerEmail || "").trim();
    const receipt = kind === "receipt";
    const subject = receipt ? `Tiger Striped Store receipt ${list[0].id}` : `Tiger Striped Store order confirmation ${list.length === 1 ? list[0].id : `${list.length} items`}`;
    const sent = await deliverEmail({ to, subject, text: tigerStoreEmailText(list, receipt) });
    const at = (/* @__PURE__ */ new Date()).toISOString();
    if (!sent.ok) {
      list.forEach((o) => {
        if (receipt) o.receiptEmailError = sent.reason || "not sent";
        else o.confirmationEmailError = sent.reason || "not sent";
      });
    } else {
      list.forEach((o) => {
        if (receipt) {
          o.receiptEmailedAt = at;
          o.receiptEmailedTo = to;
          o.receiptEmailId = String(sent.id || "");
        } else {
          o.confirmationEmailedAt = at;
          o.confirmationEmailedTo = to;
          o.confirmationEmailId = String(sent.id || "");
        }
      });
    }
    save();
    return sent;
  };
  var tigerStoreStartPayment = async ({ provider, amount, orderIds, description, email }) => {
    try {
      const res = await fetch("/api/store/payments/start", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ provider, amount: round2(amount), orderIds, description, email })
      });
      const out = await res.json().catch(() => ({}));
      if (res.ok && out && out.ok && out.url) return { ok: true, url: out.url };
      return { ok: false, error: out?.error || `Payment could not start (${res.status}).` };
    } catch {
      return { ok: false, error: "network" };
    }
  };
  var tsPhotoZoom = { scale: 1, x: 0, y: 0, min: 1, max: 4.5, moved: false, drag: null };
  var tigerStoreZoomPaint = () => {
    const img = document.getElementById("ts-photo-zoom-img");
    const label = document.getElementById("ts-zoom-label");
    const reset = document.getElementById("ts-zoom-reset");
    const out = document.getElementById("ts-zoom-out");
    const inp = document.getElementById("ts-zoom-in");
    const stage = document.getElementById("ts-zoom-stage");
    if (img) img.style.transform = `translate(${tsPhotoZoom.x}px, ${tsPhotoZoom.y}px) scale(${tsPhotoZoom.scale})`;
    if (label) label.textContent = `${Math.round(tsPhotoZoom.scale * 100)}%`;
    if (stage) stage.dataset.zoom = String(Math.round(tsPhotoZoom.scale * 100));
    if (reset) reset.disabled = tsPhotoZoom.scale <= tsPhotoZoom.min + 0.01;
    if (out) out.disabled = tsPhotoZoom.scale <= tsPhotoZoom.min + 0.01;
    if (inp) inp.disabled = tsPhotoZoom.scale >= tsPhotoZoom.max - 0.01;
  };
  var tigerStoreZoomReset = () => {
    tsPhotoZoom.scale = 1;
    tsPhotoZoom.x = 0;
    tsPhotoZoom.y = 0;
    tsPhotoZoom.moved = false;
    tsPhotoZoom.drag = null;
    tigerStoreZoomPaint();
  };
  var tigerStoreZoomBy = (delta) => {
    const next = Math.min(tsPhotoZoom.max, Math.max(tsPhotoZoom.min, Math.round((tsPhotoZoom.scale + delta) * 100) / 100));
    tsPhotoZoom.scale = next;
    if (next <= 1) {
      tsPhotoZoom.x = 0;
      tsPhotoZoom.y = 0;
    }
    tigerStoreZoomPaint();
  };
  var TS_STORE_WALK = [
    { title: "Search and categories", text: "Find gear with the search box and sort by price or XP. Category buttons cover Watches, Jewelry, Clothing, Footwear, Headwear, Safety, Tools, Mugs, Devices, Accessories, Stationery and Gift Cards." },
    { title: "Pick gender and size", text: "Every item card lists Male or Female and your size. Open Size guide for a quick summary of tops, bottoms, boots, hats, gloves and safety gear." },
    { title: "Pay with XP or dollars", text: "Partners and crews can spend available XP or dollars. Each dollar price sits near 200 XP per dollar. Dollar orders earn 100 XP per $333.33 spent, and bundle deals save on pairs of shirts, polos and hoodies." },
    { title: "Cart and checkout", text: "The cart sits at the top of the screen. Check out with XP, pay on delivery, or card with Stripe or PayPal when the office connects it. Tick Send as a gift to add a gift note and message." },
    { title: "Orders, tracking and reorder", text: "Your store orders sit at the bottom of the page. The office marks each order mailed with a tracking number, emails receipts, and you can press Reorder to put the same item, size and pay type back in the cart. Gift orders have a Print gift receipt button." },
    { title: "Returns and stock history", text: "The office marks a returned order with a reason. The item goes back on the shelf, the order leaves the sales summary, and the returned units show in the Returns column of Stock history." },
    { title: "Office stock tools", text: "The office sees low stock alerts with one email per item, a sales summary with date ranges, stock history set to 4, 8 or 12 weeks, a reorder point the office can set on each item, and a restock order list with suggested order amounts." }
  ];
  var tigerStoreWalkHtml = (step) => {
    const at = Math.min(TS_STORE_WALK.length - 1, Math.max(0, Number(step) || 0));
    const w = TS_STORE_WALK[at];
    return { at, total: TS_STORE_WALK.length, title: w.title, html: `<div class="ts-walk" id="ts-walk" data-step="${at + 1}" data-total="${TS_STORE_WALK.length}">
      <div class="ts-walk-progress" aria-hidden="true">${TS_STORE_WALK.map((_s, i) => `<span class="ts-walk-dot${i === at ? " on" : i < at ? " done" : ""}"></span>`).join("")}</div>
      <div class="tiny dim">Step ${at + 1} of ${TS_STORE_WALK.length}</div>
      <h3 class="ts-walk-title">${esc(w.title)}</h3>
      <p class="small muted">${esc(w.text)}</p>
    </div>` };
  };
  var tigerStoreOpenWalkthrough = (step = 0) => {
    const w = tigerStoreWalkHtml(step);
    const last = w.at >= w.total - 1;
    openModal({
      title: "Store walkthrough",
      subtitle: `Step ${w.at + 1} of ${w.total} \xB7 Tiger Striped Store`,
      submitLabel: last ? "Finish walkthrough" : "Next step",
      action: "tiger-store-walk-next",
      body: `<input type="hidden" id="ts-walk-step" value="${w.at}">${w.html}<div class="btn-row mt12">${w.at > 0 ? `<button class="btn sm ghost" type="button" data-action="tiger-store-walk-prev">${icon("arrow-left")}Back</button>` : ""}<button class="btn sm ghost" type="button" data-action="tiger-store-walk-close">Close</button></div>`
    });
    tigerStoreModalBright();
  };
  var tigerStoreGiftReceiptHtml = (order) => {
    const qty = Math.max(1, Number(order.qty) || 1);
    const ship = order.shipTo || {};
    return `<div class="ts-gift-receipt" data-gift-receipt="${esc(order.id || "")}">
      <div class="ts-gift-receipt-head">${icon("star")} Tiger Striped</div>
      <h2>Gift receipt</h2>
      <div class="tiny dim">No prices on this receipt</div>
      <div class="receipt mt12">
        ${kv("Gift receipt no.", esc(order.id || ""))}
        ${kv("Date", esc(fmtDate(order.at)))}
        ${kv("Item", `${qty > 1 ? `${qty} \xD7 ` : ""}${esc(order.itemName || "Item")}`)}
        ${kv("Options", `${esc(order.gender || "")} \xB7 ${esc(order.size || "")}`)}
        ${kv("Gift for", esc(ship.name || order.buyerName || "Gift recipient"))}
        ${ship.city ? kv("City", esc(ship.city)) : ""}
        ${order.giftMessage ? kv("Gift message", esc(order.giftMessage)) : ""}
        ${kv("Delivery", esc(order.status === "Mailed" ? "Mailed" : "Delivered by mail"))}
      </div>
      <div class="small mt12">Gifted with Tiger Stripes. Keep this receipt for size or return questions. No payment amounts are shown.</div>
    </div>`;
  };
  var handlersTigerStore = {
    "tiger-store-pay-return-close": () => {
      tsPayReturn = null;
      render();
    },
    "tiger-store-add-cart": (id, el) => {
      const s2 = get();
      const item = tigerStoreItemById(id, s2);
      if (!item || item.active === false) return toast("Item not available", "That item is not on the store shelf.", "warn");
      const pay = String(el?.dataset.pay || "xp") === "cash" ? "cash" : "xp";
      const card = el?.closest?.("[data-store-item]");
      const genderSel = card?.querySelector?.("select.ts-gender") || document.getElementById(`ts-gender-${item.id}`);
      const sizeSel = card?.querySelector?.("select.ts-size") || document.getElementById(`ts-size-${item.id}`);
      const genders = tigerStoreGenders(item);
      const gender = genders.includes(String(genderSel?.value || "")) ? String(genderSel.value) : genders[0];
      const sizes = tigerStoreSizeOptions(item, gender);
      const size = sizes.includes(String(sizeSel?.value || "")) ? String(sizeSel.value) : sizes[0];
      const cash = tigerStoreCash(item.price);
      const xp = tigerStoreXp(item.xp);
      const spender = xpSpender(s2);
      if (pay === "xp") {
        if (!xp) return toast("XP price not set", "The administrator has not set an XP price for this item yet.", "info");
        if (!spender) return toast("XP is for partners, crews and sales associates", "Sign in as a partner, crew member or sales associate to spend XP. You can still add the item to the cart with dollars.", "warn");
        const cartXp = tigerStoreCartLines(s2).filter((l) => l.pay === "xp" && tigerStoreItemById(l.itemId, s2)).reduce((sum, l) => sum + (tigerStoreXp(tigerStoreItemById(l.itemId, s2).xp) || 0) * tsLineQty(l), 0);
        const listTotal = cartXp + xp;
        const owed = Math.min(listTotal, tsXpNetWithUpgrade(listTotal, spender));
        if (spender.available < owed) return toast("Not enough XP", `You need ${numFmt(owed - spender.available)} more XP for this item. You have ${numFmt(spender.available)} XP available.`, "warn");
      }
      if (pay === "cash" && !cash) return toast("Dollar price not set", "The administrator has not set a dollar price for this item yet.", "info");
      const lines = tigerStoreCartLines(s2);
      const key = tsLineKey(item.id, gender, size, pay);
      const found = lines.find((l) => tsLineKey(l.itemId, l.gender, l.size, l.pay) === key);
      const nextQty = (found ? tsLineQty(found) : 0) + 1;
      const stock = tigerStoreStock(item.stock);
      if (stock !== null) {
        const already = lines.reduce((sum, l) => sum + (String(l.itemId) === String(item.id) ? tsLineQty(l) : 0), 0);
        if (stock <= 0) return toast("Sold out", `${item.name} is sold out.`, "warn");
        if (already + 1 > stock) return toast("Not enough stock", `Only ${stock} of ${item.name} ${stock === 1 ? "is" : "are"} in stock, and ${already} ${already === 1 ? "is" : "are"} already in your cart.`, "warn");
      }
      if (found) found.qty = Math.min(20, nextQty);
      else lines.push({ itemId: item.id, gender, size, pay, qty: 1 });
      save();
      toast("Added to cart", `${item.name} \xB7 ${gender} \xB7 ${size} \xB7 ${pay === "xp" ? `${numFmt(xp)} XP` : money(cash)}. Open the cart to check out.`, "ok");
    },
    "tiger-store-reorder": (id) => {
      const s2 = get();
      if (!["sales", "admin", "contractor", "worker", "customer"].includes(s2.role)) return toast("Reorder is for signed-in members", "Sign in as a customer, partner, crew member or the office to reorder.", "warn");
      const data = tigerStoreData(s2);
      const order = data.orders.find((o) => o && String(o.id) === String(id || ""));
      if (!order) return toast("Order not found", "That store order is no longer in the list.", "warn");
      const me = tigerStoreMe(s2);
      if (s2.role !== "admin" && String(order.buyerEmail || "").toLowerCase() !== me.email) return toast("That order is not yours", "You can only reorder your own store orders.", "warn");
      if (order.status === "Returned") return toast("Returned order", "This order was returned. Pick the item on the shelf to order it again.", "info");
      const item = (data.items || []).find((i) => i && String(i.id) === String(order.itemId || ""));
      if (!item || item.active === false) return toast("Item not on the shelf", `${order.itemName || "That item"} is not on the store shelf right now.`, "warn");
      const genders = tigerStoreGenders(item);
      const gender = genders.includes(String(order.gender || "")) ? String(order.gender) : genders[0];
      const sizes = tigerStoreSizeOptions(item, gender);
      const size = sizes.includes(String(order.size || "")) ? String(order.size) : "";
      if (!size) return toast("That size is no longer offered", `Pick a size for ${item.name} on the item card.`, "warn");
      const pay = order.pay === "xp" ? "xp" : "cash";
      const cash = tigerStoreCash(item.price);
      const xp = tigerStoreXp(item.xp);
      const spender = xpSpender(s2);
      if (pay === "xp") {
        if (!xp) return toast("XP price not set", "The administrator has not set an XP price for this item yet.", "info");
        if (!spender) return toast("XP is for partners, crews and sales associates", "Sign in as a partner, crew member or sales associate to spend XP. You can still add the item to the cart with dollars.", "warn");
      } else if (!cash) return toast("Dollar price not set", "The administrator has not set a dollar price for this item yet.", "info");
      const lines = tigerStoreCartLines(s2);
      const key = tsLineKey(item.id, gender, size, pay);
      const found = lines.find((l) => tsLineKey(l.itemId, l.gender, l.size, l.pay) === key);
      const have = found ? tsLineQty(found) : 0;
      let qty = Math.max(1, Number(order.qty) || 1);
      const stock = tigerStoreStock(item.stock);
      if (stock !== null) {
        const already = lines.reduce((sum, l) => sum + (String(l.itemId) === String(item.id) ? tsLineQty(l) : 0), 0);
        if (stock <= 0) return toast("Sold out", `${item.name} is sold out.`, "warn");
        if (already + qty > stock) qty = stock - already;
        if (qty <= 0) return toast("Not enough stock", `Only ${stock} of ${item.name} ${stock === 1 ? "is" : "are"} in stock, and ${already} ${already === 1 ? "is" : "are"} already in your cart.`, "warn");
      }
      if (pay === "xp") {
        const cartXp = lines.filter((l) => l.pay === "xp" && tigerStoreItemById(l.itemId, s2)).reduce((sum, l) => sum + (tigerStoreXp(tigerStoreItemById(l.itemId, s2).xp) || 0) * tsLineQty(l), 0);
        if (spender.available < cartXp + xp * qty) qty = Math.floor((spender.available - cartXp) / xp);
        if (qty <= 0) return toast("Not enough XP", `You need ${numFmt(cartXp + xp - spender.available)} more XP for this item. You have ${numFmt(spender.available)} XP available.`, "warn");
      }
      const nextQty = Math.min(20, have + qty);
      const added = nextQty - have;
      if (added <= 0) return toast("Cart is full", `You can put up to 20 of ${item.name} in the cart.`, "info");
      if (found) found.qty = nextQty;
      else lines.push({ itemId: item.id, gender, size, pay, qty: added });
      const totalText = pay === "xp" ? `${numFmt(xp * added)} XP` : money(cash * added);
      addAudit({ action: "Store reorder added to cart", subject: order.id, outcome: `${item.name} \xB7 ${gender} \xB7 ${size} \xB7 ${totalText}` });
      save();
      toast("Added back to your cart", `${added} \xD7 ${item.name} \xB7 ${gender} \xB7 ${size} \xB7 ${totalText}. Open the cart at the top of the screen to check out.`, "ok");
    },
    "tiger-store-sales-range": (id) => {
      tsStoreSummaryRange = tigerStoreSalesRangeId(String(id || "all"));
    },
    "tiger-store-walkthrough": () => {
      tigerStoreOpenWalkthrough(0);
    },
    "tiger-store-walk-next": () => {
      const at = Number(val("ts-walk-step")) || 0;
      if (at >= TS_STORE_WALK.length - 1) {
        closeModal();
        return toast("Walkthrough done", "You have seen every part of the Tiger Striped Store.", "ok");
      }
      tigerStoreOpenWalkthrough(at + 1);
    },
    "tiger-store-walk-prev": () => {
      tigerStoreOpenWalkthrough((Number(val("ts-walk-step")) || 0) - 1);
    },
    "tiger-store-walk-close": () => {
      closeModal();
    },
    "tiger-store-gift-receipt": (id) => {
      const s2 = get();
      const order = tigerStoreData(s2).orders.find((o) => o && String(o.id) === String(id || ""));
      if (!order) return toast("Order not found", "That store order is no longer in the list.", "warn");
      const me = tigerStoreMe(s2);
      if (s2.role !== "admin" && String(order.buyerEmail || "").toLowerCase() !== me.email) return toast("That order is not yours", "You can only print a receipt for your own store orders.", "warn");
      if (!order.gift) return toast("Not a gift order", "Only orders ticked as a gift have a gift receipt.", "info");
      openModal({
        title: "Gift receipt",
        subtitle: `${order.id} \xB7 ${order.itemName} \xB7 gift`,
        submitLabel: "Print gift receipt",
        action: "tiger-store-gift-receipt-print",
        body: `<input type="hidden" id="ts-gift-receipt-id" value="${esc(order.id)}">${tigerStoreGiftReceiptHtml(order)}<div class="note mt12">${icon("bill")} The gift receipt shows the item and gift message with no prices.</div>`
      });
      tigerStoreModalBright();
    },
    "tiger-store-gift-receipt-print": () => {
      const order = tigerStoreData(get()).orders.find((o) => o && String(o.id) === String(val("ts-gift-receipt-id")));
      if (!order) {
        closeModal();
        return toast("Order not found", "That store order is no longer in the list.", "warn");
      }
      document.getElementById("gift-receipt-print-sheet")?.remove();
      const sheet = document.createElement("div");
      sheet.id = "gift-receipt-print-sheet";
      sheet.className = "ts-gift-receipt-print-sheet";
      sheet.innerHTML = tigerStoreGiftReceiptHtml(order);
      document.body.appendChild(sheet);
      document.body.classList.add("printing-gift-receipt");
      const cleanup = () => {
        document.getElementById("gift-receipt-print-sheet")?.remove();
        document.body.classList.remove("printing-gift-receipt");
      };
      window.addEventListener("afterprint", cleanup, { once: true });
      setTimeout(() => window.print(), 80);
      toast("Gift receipt ready to print", `${order.itemName} \xB7 no prices shown.`, "ok");
    },
    "tiger-store-restock-email": async () => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Only the administrator can email the restock list", "Ask the office to send it.", "warn");
      const mail = tigerStoreRestockMail(s2);
      if (!mail.list.length) return toast("Nothing to restock", "No item is at or below its reorder point right now.", "info");
      const out = await deliverEmail({ to: mail.to, subject: mail.subject, text: mail.text });
      const tstore = tigerStoreData(get());
      tstore.restockEmailAt = (/* @__PURE__ */ new Date()).toISOString();
      tstore.restockEmailTo = mail.to;
      tstore.restockEmailCount = mail.list.length;
      tstore.restockEmailError = out.ok ? "" : String(out.reason || "not sent");
      save();
      if (!out.ok) return toast("Restock email not sent", `Email: ${out.reason}. Add the office mailbox (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS) or RESEND_API_KEY on the server.`, "warn");
      addAudit({ action: "Store restock list emailed", subject: "Tiger Striped Store", outcome: `${mail.list.length} items to ${mail.to}` });
      save();
      toast("Restock order list emailed", `${mail.list.length} item${mail.list.length === 1 ? "" : "s"} sent to ${mail.to}.`, "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "tiger-store-restock-copy": async () => {
      const mail = tigerStoreRestockMail(get());
      if (!mail.list.length) return toast("Nothing to restock", "No item is at or below its reorder point right now.", "info");
      const text = mail.list.map((r) => `${r.name} \xB7 order ${r.qty} (stock ${r.stock})`).join("\n");
      try {
        await navigator.clipboard.writeText(text);
        toast("Restock list copied", `${mail.list.length} item${mail.list.length === 1 ? "" : "s"} copied to the clipboard.`, "ok");
      } catch {
        toast("Restock list ready", text.slice(0, 180), "info");
      }
    },
    "tiger-store-size-guide": () => {
      tigerStoreOpenSizeGuide();
    },
    "tiger-store-size-guide-close": () => {
      closeModal();
    },
    "tiger-store-low-stock-email": async () => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Only the administrator can email the low-stock list", "Ask the office to send it.", "warn");
      return tigerStoreSendLowStockEmail();
    },
    "tiger-store-low-stock-summary-email": async () => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Only the administrator can email the low-stock summary", "Ask the office to send it.", "warn");
      const mail = tigerStoreLowStockSummaryMail(s2);
      if (!mail.list.length) return toast("Nothing low on stock", "Every counted item has more than 3 on the shelf.", "info");
      const out = await deliverEmail({ to: mail.to, subject: mail.subject, text: mail.text });
      const tstore = tigerStoreData(get());
      tstore.lowStockSummaryAt = (/* @__PURE__ */ new Date()).toISOString();
      tstore.lowStockSummaryTo = mail.to;
      tstore.lowStockSummaryCount = mail.list.length;
      tstore.lowStockSummaryId = out.ok ? String(out.id || "") : "";
      tstore.lowStockSummaryError = out.ok ? "" : String(out.reason || "not sent");
      save();
      if (!out.ok) return toast("Low-stock summary not sent", `Email: ${out.reason}. Add the office mailbox (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS) or RESEND_API_KEY on the server.`, "warn");
      addAudit({ action: "Store low-stock summary emailed", subject: "Tiger Striped Store", outcome: `${mail.list.length} items to ${mail.to}` });
      save();
      toast("Low-stock summary emailed", `${mail.list.length} item${mail.list.length === 1 ? "" : "s"} in one summary to ${mail.to}.`, "ok");
    },
    "tiger-store-notify-restock": async (id) => {
      const s2 = get();
      const item = tigerStoreItemById(id, s2);
      if (!item) return toast("Item not found", "That item is no longer in the store list.", "warn");
      const spender = xpSpender(s2);
      const me = tigerStoreMe(s2);
      const kind = spender ? String(spender.kind || "") : "";
      if (!spender || kind !== "partner" && kind !== "crew" || !me.email) return toast("Partner and crew accounts only", "Sign in as a partner or crew to get a back-in-stock email.", "warn");
      const st = tigerStoreStock(item.stock);
      if (st === null || st > 0) return toast("Item is in stock", `${item.name} can be ordered now.`, "info");
      if (tigerStoreBackInStockMine(item.id, s2, me.email)) return toast("Notice is already on", `We will email ${me.email} when ${item.name} is back in stock.`, "info");
      tigerStoreBackInStock(s2).push({ itemId: String(item.id), email: me.email, name: me.name, role: kind, at: (/* @__PURE__ */ new Date()).toISOString() });
      save();
      toast("Back-in-stock notice on", `We will email ${me.email} when ${item.name} is back in stock.`, "ok");
    },
    "tiger-store-notify-restock-off": async (id) => {
      const s2 = get();
      const me = tigerStoreMe(s2);
      const item = tigerStoreItemById(id, s2);
      if (!me.email) return toast("Sign in first", "Sign in to change a back-in-stock notice.", "warn");
      const before = tigerStoreBackInStockFor(id, s2).length;
      const data = tigerStoreData(s2);
      data.backInStock = tigerStoreBackInStock(s2).filter((row) => !(String(row.itemId) === String(id || "") && String(row.email || "").toLowerCase() === me.email));
      save();
      if (tigerStoreBackInStockFor(id, s2).length === before) return toast("No notice to remove", `There was no back-in-stock notice for ${item?.name || "this item"}.`, "info");
      toast("Back-in-stock notice off", `We will not email ${me.email} about ${item?.name || "this item"}.`, "info");
    },
    "tiger-store-low-stock-item-email": async (id) => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Only the administrator can email low-stock items", "Ask the office to send it.", "warn");
      const item = tigerStoreItemById(id, s2);
      if (!item) return toast("Item not found", "That item is no longer in the store list.", "warn");
      const st = tigerStoreStock(item.stock);
      const level = tigerStoreLowLevel(item);
      if (st === null || st > level) return toast("Not low on stock", `${item.name} is not at or below its low-stock level (${level}).`, "info");
      return tigerStoreSendLowStockMail(item);
    },
    "tiger-store-filter-cat": (id) => {
      const cat = String(id || "All");
      tsStoreUi.cat = TS_STORE_CATEGORIES.includes(cat) ? cat : "All";
    },
    "tiger-store-filter-clear": () => {
      tsStoreUi.q = "";
      tsStoreUi.cat = "All";
      tsStoreUi.sort = "featured";
    },
    "tiger-store-cart-open": () => {
      tigerStoreOpenCart();
    },
    "tiger-store-cart-inc": (id) => {
      const s2 = get();
      const lines = tigerStoreCartLines(s2);
      const line = lines.find((l) => tsLineKey(l.itemId, l.gender, l.size, l.pay) === String(id || ""));
      if (!line) return;
      const item = tigerStoreItemById(line.itemId, s2);
      const stock = item ? tigerStoreStock(item.stock) : null;
      const already = lines.reduce((sum, l) => sum + (String(l.itemId) === String(line.itemId) ? tsLineQty(l) : 0), 0);
      if (stock !== null && already + 1 > stock) return toast("Not enough stock", `Only ${stock} of ${item?.name || "this item"} ${stock === 1 ? "is" : "are"} in stock.`, "warn");
      if (line.pay === "xp") {
        const spender = xpSpender(s2);
        const xp = tigerStoreXp(item?.xp);
        const totals = tigerStoreCartTotals(s2, lines);
        if (xp && spender && totals.xp + xp > spender.available) return toast("Not enough XP", `You only have ${numFmt(spender.available)} XP available.`, "warn");
      }
      line.qty = Math.min(20, tsLineQty(line) + 1);
      save();
      tigerStoreOpenCart();
    },
    "tiger-store-cart-dec": (id) => {
      const s2 = get();
      const lines = tigerStoreCartLines(s2);
      const at = lines.findIndex((l) => tsLineKey(l.itemId, l.gender, l.size, l.pay) === String(id || ""));
      if (at < 0) return;
      if (tsLineQty(lines[at]) <= 1) lines.splice(at, 1);
      else lines[at].qty = tsLineQty(lines[at]) - 1;
      save();
      if (!lines.length) {
        closeModal();
        toast("Cart is empty", "Add another store item when you are ready.", "info");
      } else tigerStoreOpenCart();
    },
    "tiger-store-cart-remove": (id) => {
      const s2 = get();
      const data = tigerStoreData(s2);
      const key = tigerStoreCartKey(s2);
      const lines = tigerStoreCartLines(s2);
      const keep = lines.filter((l) => tsLineKey(l.itemId, l.gender, l.size, l.pay) !== String(id || ""));
      data.carts[key] = keep;
      save();
      if (!keep.length) {
        closeModal();
        toast("Removed from cart", "Your cart is empty now.", "ok");
      } else tigerStoreOpenCart();
    },
    "tiger-store-cart-checkout": async () => {
      const s2 = get();
      const data = tigerStoreData(s2);
      const lines = tigerStoreCartLines(s2);
      if (!lines.length) {
        closeModal();
        return toast("Your cart is empty", "Add a store item before checking out.", "warn");
      }
      const spender = xpSpender(s2);
      const quote = [];
      for (const line of lines) {
        const item = tigerStoreItemById(line.itemId, s2);
        if (!item || item.active === false) return toast("An item is no longer available", "Remove it from the cart and try again.", "warn");
        const gender = String(line.gender || "");
        const size = String(line.size || "");
        if (!tigerStoreGenders(item).includes(gender) || !tigerStoreSizeOptions(item, gender).includes(size)) return toast("Pick the options again", `The gender or size for ${item.name} changed. Remove it and add it again.`, "warn");
        const qty = tsLineQty(line);
        if (line.pay === "xp") {
          const xp = tigerStoreXp(item.xp);
          if (!xp) return toast("XP price not set", `The XP price for ${item.name} is not set. Remove it from the cart.`, "warn");
          quote.push({ line, item, qty, unitCash: 0, unitXp: xp });
        } else {
          const cash = tigerStoreCash(item.price);
          if (!cash) return toast("Dollar price not set", `The dollar price for ${item.name} is not set. Remove it from the cart.`, "warn");
          quote.push({ line, item, qty, unitCash: cash, unitXp: 0 });
        }
      }
      const need = {};
      quote.forEach((q) => { need[q.item.id] = (need[q.item.id] || 0) + q.qty; });
      for (const [itemId, qty] of Object.entries(need)) {
        const item = tigerStoreItemById(itemId, s2);
        const stock = tigerStoreStock(item?.stock);
        if (stock !== null && qty > stock) return toast("Not enough stock", `${item?.name || "An item"} has ${stock} left, and your cart asks for ${qty}. Lower the quantity and try again.`, "warn");
      }
      const xpListTotal = quote.reduce((sum, q) => sum + q.unitXp * q.qty, 0);
      const wantSuperXp = Boolean(document.getElementById("ts-use-xp-super")?.checked);
      let xpUpgrade = null;
      if (wantSuperXp && xpListTotal > 0) {
        if (!spender) return toast("No XP to spend", "Sign in as a partner, crew or sales associate to use XP, or remove the XP items from the cart.", "warn");
        if (superUpgradeTokens(spender.kind, spender.partnerId) < 1) return toast("Not enough Super XP", `You need 1 super token (${numFmt(SUPER_TOKEN_XP)} Super XP) for the XP upgrade.`, "warn");
        const save = Math.floor(xpListTotal * XP_STORE_SUPER_UPGRADE.pct);
        xpUpgrade = { save, xpTotal: xpListTotal - save, tokens: 1 };
      }
      const xpTotal = xpUpgrade ? xpUpgrade.xpTotal : xpListTotal;
      const quoteDeals = tigerStoreApplyDeals(quote.map((q) => ({ itemId: q.item.id, qty: q.qty, isXp: !q.unitCash })));
      const dealLeft = {};
      quoteDeals.forEach((d) => { dealLeft[d.itemId] = round2((dealLeft[d.itemId] || 0) + d.save); });
      const quoteDiscounts = quote.map((q) => {
        if (!q.unitCash) return 0;
        const left = dealLeft[q.item.id] || 0;
        if (left <= 0) return 0;
        const gross = round2(q.unitCash * q.qty);
        const take = round2(Math.min(gross, left));
        dealLeft[q.item.id] = round2(left - take);
        return take;
      });
      const cashGross = round2(quote.reduce((sum, q) => sum + q.unitCash * q.qty, 0));
      const cashTotal = round2(Math.max(0, cashGross - quoteDiscounts.reduce((sum, n) => sum + n, 0)));
      const cartCodeApplied = tigerStoreCartCode(s2);
      const codeRow = cartCodeApplied ? tigerStoreDiscountForCash(cartCodeApplied, cashTotal, s2) : null;
      if (codeRow && !codeRow.ok) return toast("Discount code not valid", `${codeRow.message} Remove the code in the cart and try again.`, "warn");
      const codeSaving = codeRow && codeRow.ok ? codeRow.saving : 0;
      const codeSaves = quote.map(() => 0);
      if (codeSaving > 0) {
        let left = codeSaving;
        const cashLines = quote.map((q, i) => ({ q, i })).filter((x) => x.q.unitCash);
        cashLines.forEach((x, k) => {
          const gross = round2(x.q.unitCash * x.q.qty);
          const net = round2(Math.max(0, gross - (quoteDiscounts[x.i] || 0)));
          const take = k === cashLines.length - 1 ? Math.min(net, left) : round2(Math.min(net, left, codeSaving * net / cashTotal));
          codeSaves[x.i] = Math.max(0, take);
          left = round2(left - codeSaves[x.i]);
        });
        if (left > 0) {
          cashLines.forEach((x) => {
            if (left <= 0) return;
            const gross = round2(x.q.unitCash * x.q.qty);
            const net = round2(Math.max(0, gross - (quoteDiscounts[x.i] || 0)));
            const canTake = round2(net - codeSaves[x.i]);
            const add = round2(Math.min(canTake, left));
            if (add > 0) {
              codeSaves[x.i] = round2(codeSaves[x.i] + add);
              left = round2(left - add);
            }
          });
        }
      }
      const cashFinal = round2(Math.max(0, cashTotal - codeSaving));
      if (xpTotal) {
        if (!spender) return toast("No XP to spend", "Sign in as a partner, crew member or sales associate to use XP, or remove the XP items from the cart.", "warn");
        if (spender.available < xpTotal) return toast("Not enough XP", `You need ${numFmt(xpTotal - spender.available)} more XP for this cart.`, "warn");
      }
      const shipName = val("ts-ship-name");
      const street = val("ts-ship-street");
      const city = val("ts-ship-city");
      const province = val("ts-ship-province") || "Alberta";
      const postal = val("ts-ship-postal");
      const phone = val("ts-ship-phone");
      const gift = Boolean(document.getElementById("ts-gift-tick")?.checked);
      const giftMessage = gift ? val("ts-gift-message").slice(0, 140) : "";
      const saveAddr = Boolean(document.getElementById("ts-save-address-tick")?.checked);
      const saveAddrLabel = saveAddr ? val("ts-save-address-name").slice(0, 40) : "";
      const pickedSavedId = val("ts-saved-address");
      if (!shipName || !street || !city || !postal) return toast("Add your house address", "Full name, street address, city and postal code are needed for delivery.", "warn");
      const shipMethod = val("ts-ship-method") === "tool_delivery" ? "tool_delivery" : "mail";
      const receiverCity = typeof TD_FLAT_RECEIVING_CITY === "string" ? TD_FLAT_RECEIVING_CITY : "Calgary";
      if (shipMethod === "tool_delivery") {
        if (typeof tdFlatSameCity !== "function" || typeof tdFlatCreateRequest !== "function") return toast("Tool Delivery is not available", "Reload the page, or choose mail delivery.", "warn");
        if (!tdFlatSameCity(city, receiverCity)) return toast("Same city only", `Tool Delivery Driver works only when the delivery city matches Tiger Striped's receiving city (${receiverCity}). Pick mail or enter ${receiverCity}.`, "warn");
      }
      if (!tsPayStatus.checked) await tigerStoreFetchPayStatus();
      const me = tigerStoreMe(s2);
      const creditBalance = tigerStoreCreditBalance(s2, me.email);
      const useCredit = creditBalance > 0 && Boolean(document.getElementById("ts-use-credit")?.checked);
      const creditApplied = useCredit ? round2(Math.min(cashFinal, creditBalance)) : 0;
      const cashDueFinal = round2(Math.max(0, cashFinal - creditApplied));
      const method = cashDueFinal > 0 ? String(val("ts-cart-pay") || "delivery") : creditApplied > 0 ? "credit" : "delivery";
      if (cashDueFinal > 0 && method === "stripe" && !tsPayStatus.stripe) return toast("Stripe is not set up yet", "Choose pay on delivery, or add the Stripe key on the server first.", "warn");
      if (cashDueFinal > 0 && method === "paypal" && !tsPayStatus.paypal) return toast("PayPal is not set up yet", "Choose pay on delivery, or add the PayPal keys on the server first.", "warn");
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const groupId = uid("TSO");
      const orderIds = quote.map((_q, i) => (i === 0 ? groupId : `${groupId}-${i + 1}`));
      let payUrl = "";
      if (cashDueFinal > 0 && method !== "delivery") {
        const started = await tigerStoreStartPayment({
          provider: method,
          amount: cashDueFinal,
          orderIds,
          description: `Tiger Striped Store order ${groupId}`,
          email: me.email
        });
        if (!started.ok) return toast("Card payment not started", started.error === "network" ? "Check your connection, or pick pay on delivery and try again." : started.error, "warn");
        payUrl = started.url;
      }
      /* Move the store credit before anything on the order changes, so a refused
         credit move leaves the cart, stock, XP and orders untouched. */
      let creditMoved = null;
      if (creditApplied > 0) {
        creditMoved = tigerStoreCreditMove(s2, me.email, -creditApplied, { kind: "store-purchase", orderId: groupId, note: `Store order ${groupId}`, by: me.email, at: now });
        if (!creditMoved.ok) return toast("Store credit not applied", creditMoved.error || "Your store credit could not be used.", "warn");
      }
      let upgradeRow = null;
      if (xpUpgrade) {
        const up = superXpUpgradeSpend(spender.kind, spender.partnerId, { area: "store", itemId: XP_STORE_SUPER_UPGRADE.id, name: XP_STORE_SUPER_UPGRADE.name, refId: groupId, label: `Super XP upgrade \xB7 Tiger Striped Store \xB7 ${groupId}` });
        if (!up.ok) return toast("Not enough Super XP", up.error, "warn");
        upgradeRow = up.row;
      }
      const xpLineCosts = (() => {
        if (!xpUpgrade) return quote.map((q) => q.unitXp * q.qty);
        let left = xpUpgrade.xpTotal;
        const idxs = quote.map((q, i) => (q.unitXp ? i : -1)).filter((i) => i >= 0);
        return quote.map((q, i) => {
          if (!q.unitXp) return 0;
          const last = i === idxs[idxs.length - 1];
          const cost = last ? left : Math.floor(q.unitXp * q.qty * (1 - XP_STORE_SUPER_UPGRADE.pct));
          left -= cost;
          return cost;
        });
      })();
      const upMeta = superUpgradeMeta(upgradeRow);
      const stockBefore = {};
      const spendRows = [];
      let creditLeft = creditApplied;
      const created = quote.map((q, i) => {
        if (stockBefore[q.item.id] === void 0) stockBefore[q.item.id] = tigerStoreStock(q.item.stock);
        let spendRow = null;
        if (q.unitXp && spender) {
          spendRow = xpSpendCreate({
            kind: spender.kind,
            partnerId: spender.partnerId,
            crew: spender.crew,
            area: "store",
            itemId: q.item.id,
            name: q.item.name,
            cost: xpLineCosts[i],
            meta: { orderId: orderIds[i], gender: q.line.gender, size: q.line.size, qty: q.qty, xpListPrice: q.unitXp * q.qty, ...upMeta }
          });
          if (spendRow) spendRows.push(spendRow);
        }
        const dealSave = quoteDiscounts[i] || 0;
        const dealRow = dealSave > 0 ? quoteDeals.find((d) => d.itemId === q.item.id) : null;
        const lineNet = q.unitCash ? round2(Math.max(0, q.unitCash * q.qty - dealSave - (codeSaves[i] || 0))) : 0;
        const lineCredit = q.unitCash ? round2(Math.min(lineNet, creditLeft)) : 0;
        creditLeft = round2(creditLeft - lineCredit);
        const lineDue = round2(lineNet - lineCredit);
        const methodLabel = q.unitXp ? "XP" : lineCredit > 0 && lineDue === 0 ? "Store credit" : lineCredit > 0 ? `Store credit + ${tigerStorePaymentLabel(method)}` : tigerStorePaymentLabel(method);
        const countedAtSale = stockBefore[q.item.id] !== undefined && stockBefore[q.item.id] !== null;
        return {
          id: orderIds[i],
          groupId,
          at: now,
          itemId: q.item.id,
          itemName: q.item.name,
          category: q.item.category,
          gender: q.line.gender,
          size: q.line.size,
          qty: q.qty,
          pay: q.unitXp ? "xp" : "cash",
          unitPrice: q.unitCash || tigerStoreCash(q.item.price),
          xpCost: q.unitXp || tigerStoreXp(q.item.xp),
          subtotal: q.unitCash ? round2(q.unitCash * q.qty) : 0,
          bundleSave: dealSave,
          bundleDeal: dealRow ? dealRow.label : "",
          discountCode: q.unitCash && codeSaves[i] > 0 ? codeRow.code : "",
          discountLabel: q.unitCash && codeSaves[i] > 0 ? codeRow.label : "",
          discountSave: q.unitCash ? codeSaves[i] || 0 : 0,
          amountDue: q.unitCash ? lineDue : 0,
          creditUsed: lineCredit,
          stockCountedAtSale: countedAtSale,
          stockBeforeSale: countedAtSale ? stockBefore[q.item.id] : null,
          xpListPrice: q.unitXp ? q.unitXp * q.qty : 0,
          xpSuperSave: xpUpgrade && q.unitXp ? (q.unitXp * q.qty) - xpLineCosts[i] : 0,
          ...upMeta,
          xpSpent: q.unitXp ? xpLineCosts[i] : 0,
          paymentMethod: q.unitXp ? "xp" : lineDue === 0 && lineCredit > 0 ? "credit" : method,
          paymentStatus: q.unitXp ? "Paid with XP" : lineDue === 0 && lineCredit > 0 ? "Paid with store credit" : lineCredit > 0 ? "Partially paid with store credit" : method === "delivery" ? "Due on delivery" : `Payment started with ${tigerStorePaymentLabel(method)}`,
          payment: methodLabel,
          delivery: shipMethod === "tool_delivery" ? "Tool Delivery Driver" : "Mail",
          status: shipMethod === "tool_delivery" ? "To deliver" : "To mail",
          deliveryFee: shipMethod === "tool_delivery" ? 105 : 0,
          buyerKind: spender?.kind || s2.role,
          partnerId: spender?.partnerId || "",
          crew: spender?.crew || "",
          buyerName: shipName,
          buyerEmail: me.email,
          buyerRole: s2.role,
          shipTo: { name: shipName, street, city, province, postal, phone },
          gift,
          giftMessage,
          xpSpendId: spendRow ? spendRow.id : ""
        };
      });
      const earnRow = cashFinal > 0 && spender ? xpEarnCreate({
        kind: spender.kind,
        partnerId: spender.partnerId,
        crew: spender.crew,
        area: "store",
        action: "buy",
        refId: groupId,
        name: created.filter((o) => o.pay === "cash").map((o) => o.itemName).join(", "),
        amount: cashFinal,
        meta: { orderIds, buyerEmail: me.email }
      }) : null;
      const prevCart = lines.map((l) => ({ ...l }));
      Object.entries(need).forEach(([itemId, qty]) => {
        if (stockBefore[itemId] !== undefined && stockBefore[itemId] !== null) {
          const item = tigerStoreItemById(itemId, s2);
          if (item) item.stock = Math.max(0, stockBefore[itemId] - qty);
        }
      });
      data.orders = created.slice().reverse().concat(data.orders);
      data.carts[tigerStoreCartKey(s2)] = [];
      let tdReq = null;
      if (shipMethod === "tool_delivery") {
        const pickupAddr = typeof TD_FLAT_RECEIVING_ADDRESS === "string" ? TD_FLAT_RECEIVING_ADDRESS : "Bay 4, 4720 14 Street NE, Calgary, AB";
        const dropAddr = `${street}, ${city}, ${province} ${postal}`.trim();
        tdReq = tdFlatCreateRequest({
          source: "Tiger Store", sourceLabel: "Tiger Store", sourceRef: groupId,
          party: shipName, requestedByName: shipName, email: me.email, phone,
          sellerCity: receiverCity, buyerCity: city,
          pickupAddress: pickupAddr, dropoffAddress: dropAddr,
          tools: `Tiger Store order ${groupId}: ${created.map((o) => `${o.qty > 1 ? `${o.qty} x ` : ""}${o.itemName} (${o.gender}/${o.size})`).join(", ")}`.slice(0, 300),
          toolCount: created.reduce((n5, o) => n5 + Math.max(1, Number(o.qty) || 1), 0),
          notes: `Tiger Store order ${groupId}. Mail or pick up from the store; flat $105 delivery fee ($100 + $5 GST), Tiger Striped keeps $20, driver gets $80.`
        });
        if (!tdReq) {
          data.orders = data.orders.filter((o) => !created.some((c) => c.id === o.id));
          data.carts[tigerStoreCartKey(s2)] = lines.map((l) => ({ ...l }));
          Object.entries(stockBefore).forEach(([itemId, stock]) => {
            const item = tigerStoreItemById(itemId, s2);
            if (item) item.stock = stock;
          });
          return toast("Tool Delivery job not created", "Check the address and city, or choose mail delivery and try again.", "warn");
        }
        const tdInfo = { id: tdReq.id, method: "tool_delivery", flatRate: tdReq.flatRate, pickupAddress: tdReq.pickupAddress, dropoffAddress: tdReq.dropoffAddress, customerTotal: 105, driverPay: 80, tigerFee: 20 };
        created.forEach((o) => { o.tdRequestId = tdReq.id; o.tdRequest = tdInfo; });
      }
      const prevCartCode = cartCodeApplied;
      if (codeSaving) {
        const codeRec = tigerStoreFindDiscount(codeRow.code, s2);
        if (codeRec) {
          codeRec.uses = (Number(codeRec.uses) || 0) + 1;
          codeRec.lastUsedAt = now;
        }
      }
      tigerStoreSetCartCode("", s2);
      const prevSavedAddresses = JSON.stringify(data.savedAddresses || []);
      if (saveAddr) tigerStoreSaveAddress(s2, { name: shipName, street, city, province, postal, phone }, me.email, saveAddrLabel);
      else if (pickedSavedId) {
        const usedAddr = tigerStoreSavedAddressById(pickedSavedId, s2, me.email);
        if (usedAddr) usedAddr.at = now;
      }
      addAudit({ action: "Tiger Striped Store order", subject: groupId, outcome: created.map((o) => `${o.qty > 1 ? `${o.qty} x ` : ""}${o.itemName} ${o.gender}/${o.size} ${o.pay === "xp" ? `${numFmt(o.xpSpent)} XP` : `${money(o.amountDue)} ${o.paymentMethod}`}`).join(" + ") + `${xpUpgrade ? ` \xB7 Super XP upgrade 1 super token (${numFmt(SUPER_TOKEN_XP)} Super XP) \xB7 ${numFmt(xpUpgrade.save)} XP off` : ""}${earnRow ? ` \xB7 +${numFmt(earnRow.xp)} XP earned` : ""}${codeSaving ? ` \xB7 code ${codeRow.code} \u2212${money(codeSaving)}` : ""} \xB7 ${shipMethod === "tool_delivery" ? `Tool Delivery Driver same city · flat $105 ($20 Tiger Striped, $80 driver) · job ${tdReq?.id || ""}` : "mail"} to ${street}, ${city}, ${province} ${postal} \xB7 ${me.name}` });
      if (save() === false) {
        if (tdReq) {
          const tlState = typeof tdState === "function" ? tdState() : null;
          if (tlState) tlState.requests = (tlState.requests || []).filter((r) => r && r.id !== tdReq.id);
        }
        const ids = new Set(created.map((o) => o.id));
        data.orders = data.orders.filter((o) => !ids.has(o.id));
        spendRows.forEach((r) => {
          s2.roofing.xpSpend = (s2.roofing.xpSpend || []).filter((row) => row.id !== r.id);
        });
        if (earnRow) s2.roofing.xpEarn = (s2.roofing.xpEarn || []).filter((row) => row.id !== earnRow.id);
        if (upgradeRow) {
          const rec = spender ? superOwnerRecord(spender.kind, spender.partnerId) : null;
          if (rec) {
            rec.superXp = superXpBalance(rec) + SUPER_TOKEN_XP;
            rec.superUpgradesUsed = Math.max(0, (Number(rec.superUpgradesUsed) || 0) - 1);
            rec.superXpHistory = superXpHistoryOf(rec).filter((row) => row && row.id !== upgradeRow.id);
          }
          const auditIdx = (s2.audit || []).findIndex((a) => a && a.action === "Super XP upgrade" && String(a.outcome || "").includes(String(groupId)));
          if (auditIdx >= 0) s2.audit.splice(auditIdx, 1);
        }
        Object.entries(stockBefore).forEach(([itemId, stock]) => {
          const item = tigerStoreItemById(itemId, s2);
          if (item) item.stock = stock;
        });
        data.carts[tigerStoreCartKey(s2)] = prevCart;
        data.savedAddresses = JSON.parse(prevSavedAddresses);
        if (prevCartCode) data.cartCodes[tigerStoreCartKey(s2)] = prevCartCode;
        if (creditMoved) {
          const row = tigerStoreCreditFor(s2, me.email, false);
          if (row) {
            row.balance = round2((Number(row.balance) || 0) + creditApplied);
            row.totalSpent = round2(Math.max(0, (Number(row.totalSpent) || 0) - creditApplied));
          }
          const ledger = tigerStoreCreditLedger(s2);
          const idx = ledger.findIndex((e) => e && e.id === creditMoved.entry.id);
          if (idx >= 0) ledger.splice(idx, 1);
        }
        if (codeSaving) {
          const codeRec = tigerStoreFindDiscount(codeRow.code, s2);
          if (codeRec) {
            codeRec.uses = Math.max(0, (Number(codeRec.uses) || 0) - 1);
            if (codeRec.uses === 0) codeRec.lastUsedAt = "";
          }
        }
        return toast("Could not save the order", "Free a little space on this device and try again.", "warn");
      }
      if (typeof reconcile === "function") reconcile();
      closeModal();
      const first = created[0];
      toast(shipMethod === "tool_delivery" ? "Order placed for Tool Delivery" : "Order placed for mail", created.length === 1
        ? `${first.qty > 1 ? `${first.qty} \xD7 ` : ""}${first.itemName} \xB7 ${first.gender} \xB7 ${first.size} \xB7 ${first.pay === "xp" ? `${numFmt(first.xpSpent)} XP spent` : first.amountDue > 0 ? `${money(first.amountDue)} due` : creditApplied > 0 ? "paid with store credit" : `${money(first.amountDue)} due`}.${creditApplied ? ` Store credit used: ${money(creditApplied)}.` : ""}${codeSaving ? ` Code ${codeRow.code} saved ${money(codeSaving)}.` : ""}${earnRow ? ` You earned ${numFmt(earnRow.xp)} XP.` : ""} ${payUrl ? `Taking you to ${tigerStorePaymentLabel(method)} to pay.` : "Mailed to " + street + ", " + city + "."}`
        : `${created.length} orders placed and mailed to ${street}, ${city}. ${xpTotal ? `${numFmt(xpTotal)} XP spent. ` : ""}${cashDueFinal ? `${money(cashDueFinal)} due. ` : creditApplied ? "Paid with store credit. " : ""}${creditApplied ? `Store credit used: ${money(creditApplied)}. ` : ""}${codeSaving ? `Code ${codeRow.code} saved ${money(codeSaving)}. ` : ""}${earnRow ? `You earned ${numFmt(earnRow.xp)} XP. ` : ""}${payUrl ? `Taking you to ${tigerStorePaymentLabel(method)} to pay.` : ""}`, "ok");
      const sent = await tigerStoreEmailOrders(created, "confirmation");
      if (!sent.ok && sent.reason && !["placeholder", "no-address"].includes(sent.reason)) {
        toast("Confirmation email not sent", "The order is saved. The confirmation email could not be sent now.", "warn");
      }
      window.dispatchEvent(new HashChangeEvent("hashchange"));
      if (payUrl) window.location.href = payUrl;
    },
    "tiger-store-track-lookup": () => {
      const typedOrder = val("ts-lookup-order");
      const typedEmail = val("ts-lookup-email");
      const orderNo = typedOrder.toUpperCase().replace(/\s+/g, "");
      const email = typedEmail.toLowerCase();
      const fail = (msg) => {
        tsTrackLookup = { order: typedOrder, email: typedEmail, error: msg };
        toast("Order not found", msg, "warn");
      };
      if (!orderNo || !email) return fail("Type your order number and the email used at checkout.");
      const data = tigerStoreData(get());
      const order = (data.orders || []).find((o) => o && (String(o.id || "").toUpperCase() === orderNo || String(o.groupId || "").toUpperCase() === orderNo) && String(o.buyerEmail || "").trim().toLowerCase() === email);
      if (!order) return fail("No order matches that order number and email. Check both and try again.");
      tsTrackLookup = { order: "", email: "", error: "" };
      const target = tigerStoreTrackPath(order);
      toast("Order found", `Opening order ${order.groupId || order.id}.`, "ok");
      if (location.hash === target) window.dispatchEvent(new HashChangeEvent("hashchange"));
      else location.hash = target;
    },
    "tiger-store-monthly-report-email": async () => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Only the office can send the monthly report", "Ask the administrator to send the store report.", "warn");
      const res = await tigerStoreSendMonthlyReport(s2, { quiet: false });
      if (res && res.ok) {
        const note = document.getElementById("ts-monthly-report-note");
        if (note) note.innerHTML = tigerStoreMonthlyReportNoteHtml(s2);
        const card = document.getElementById("tiger-store-monthly-report");
        if (card) {
          card.dataset.sentMonth = res.report.month;
          card.dataset.sentId = String(tigerStoreData(s2).monthlyReportId || "");
        }
      }
    },
    "tiger-store-export-orders": () => {
      if (get().role !== "admin") return toast("Only the office can export store data", "Ask the administrator to export store records.", "warn");
      const built = tigerStoreExportOrders();
      const done = tigerStoreDownloadCsv(built);
      addAudit({ action: "Store orders exported", subject: "Tiger Striped Store", outcome: `${built.count} order${built.count === 1 ? "" : "s"} \xB7 ${done.filename}` });
      save();
      toast("Orders exported", `${built.count} order${built.count === 1 ? "" : "s"} saved to ${done.filename}. Open it in Excel.`, "ok");
    },
    "tiger-store-export-stock": () => {
      if (get().role !== "admin") return toast("Only the office can export store data", "Ask the administrator to export store records.", "warn");
      const built = tigerStoreExportStock();
      const done = tigerStoreDownloadCsv(built);
      addAudit({ action: "Store stock history exported", subject: "Tiger Striped Store", outcome: `${built.count} item${built.count === 1 ? "" : "s"} \xB7 ${built.weeks} weeks \xB7 ${done.filename}` });
      save();
      toast("Stock history exported", `${built.count} item${built.count === 1 ? "" : "s"} over ${built.weeks} weeks saved to ${done.filename}. Open it in Excel.`, "ok");
    },
    "tiger-store-export-customers": () => {
      if (get().role !== "admin") return toast("Only the office can export store data", "Ask the administrator to export store records.", "warn");
      const built = tigerStoreExportCustomers();
      const done = tigerStoreDownloadCsv(built);
      addAudit({ action: "Store sales by customer exported", subject: "Tiger Striped Store", outcome: `${built.count} customer${built.count === 1 ? "" : "s"} \xB7 ${done.filename}` });
      save();
      toast("Sales by customer exported", `${built.count} customer${built.count === 1 ? "" : "s"} saved to ${done.filename}. Open it in Excel.`, "ok");
    },
    "tiger-store-export-audit": () => {
      if (get().role !== "admin") return toast("Only the office can export the audit trail", "Ask the administrator to export store records.", "warn");
      const built = tigerStoreExportAudit();
      const done = tigerStoreDownloadCsv(built);
      addAudit({ action: "Store audit trail exported", subject: "Tiger Striped Store", outcome: `${built.count} audit line${built.count === 1 ? "" : "s"} \xB7 ${done.filename}` });
      save();
      toast("Audit trail exported", `${built.count} audit line${built.count === 1 ? "" : "s"} saved to ${done.filename}.`, "ok");
    },
    "tiger-store-export-backup": () => {
      if (get().role !== "admin") return toast("Only the office can download a store backup", "Ask the administrator for a store backup.", "warn");
      addAudit({ action: "Store backup downloaded", subject: "Tiger Striped Store", outcome: "Full store JSON backup" });
      save();
      const backup = tigerStoreBackupObject();
      const filename = `tiger-store-backup-${todayISO()}.json`;
      const done = tigerStoreDownloadJson({ filename, rows: backup });
      toast("Store backup downloaded", `${backup.counts.items} items, ${backup.counts.orders} orders and ${backup.counts.auditLines} audit lines saved to ${done.filename}.`, "ok");
    },
    "tiger-store-discount-new": () => {
      if (get().role !== "admin") return toast("Only the administrator can add discount codes", "Ask the office to make a store discount code.", "warn");
      tigerStoreOpenDiscountForm(null);
    },
    "tiger-store-discount-edit": (id) => {
      if (get().role !== "admin") return toast("Only the administrator can edit discount codes", "Ask the office to change a discount code.", "warn");
      const row = tigerStoreDiscountCodes().find((c) => String(c.id) === String(id || ""));
      if (!row) return toast("Discount code not found", "That code is no longer in the list.", "warn");
      tigerStoreOpenDiscountForm(row);
    },
    "tiger-store-discount-toggle": (id) => {
      if (get().role !== "admin") return toast("Only the administrator can change discount codes", "Ask the office to turn a code on or off.", "warn");
      const row = tigerStoreDiscountCodes().find((c) => String(c.id) === String(id || ""));
      if (!row) return toast("Discount code not found", "That code is no longer in the list.", "warn");
      row.active = row.active === false;
      row.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      addAudit({ action: row.active ? "Store discount turned on" : "Store discount turned off", subject: row.code, outcome: `${row.code} \xB7 ${tigerStoreDiscountCodeText(row)}` });
      if (save() === false) return toast("Could not save the code", "Free a little space on this device and try again.", "warn");
      toast(row.active ? "Discount code turned on" : "Discount code turned off", `${row.code} \xB7 ${tigerStoreDiscountCodeText(row)}${row.active ? " can be used at checkout." : " cannot be used at checkout."}`, row.active ? "ok" : "info");
    },
    "tiger-store-discount-delete": (id) => {
      if (get().role !== "admin") return toast("Only the administrator can delete discount codes", "Ask the office to remove a discount code.", "warn");
      const s2 = get();
      const codes = tigerStoreDiscountCodes(s2);
      const row = codes.find((c) => String(c.id) === String(id || ""));
      if (!row) return toast("Discount code not found", "That code is no longer in the list.", "warn");
      const data = tigerStoreData(s2);
      codes.splice(codes.indexOf(row), 1);
      if (data.cartCodes && typeof data.cartCodes === "object") {
        Object.keys(data.cartCodes).forEach((key) => {
          if (String(data.cartCodes[key] || "").toUpperCase() === row.code) delete data.cartCodes[key];
        });
      }
      addAudit({ action: "Store discount deleted", subject: row.code, outcome: `${row.code} \xB7 ${tigerStoreDiscountCodeText(row)}` });
      if (save() === false) return toast("Could not delete the code", "Free a little space on this device and try again.", "warn");
      toast("Discount code deleted", `${row.code} was removed. Carts that used it now show the full price.`, "info");
    },
    "tiger-store-discount-save": () => {
      const s2 = get();
      if (s2.role !== "admin") {
        closeModal();
        return toast("Only the administrator can save discount codes", "Ask the office to make a store discount code.", "warn");
      }
      const id = val("ts-disc-id");
      const raw = val("ts-disc-code").trim().toUpperCase().replace(/\s+/g, "");
      if (!/^[A-Z0-9][A-Z0-9_-]{1,19}$/.test(raw)) return toast("Check the code", "Use 2 to 20 capital letters or numbers with no spaces, for example CREW10.", "warn");
      const kind = val("ts-disc-kind") === "cash" ? "cash" : "percent";
      const num = Number(val("ts-disc-value").trim());
      if (!Number.isFinite(num) || num <= 0) return toast("Check the amount", kind === "percent" ? "Use a whole percent from 1 to 100." : "Use a dollar amount above 0.", "warn");
      const value = kind === "percent" ? Math.round(num) : round2(num);
      if (kind === "percent" && (value < 1 || value > 100 || Math.abs(num - value) > 1e-6)) return toast("Check the amount", "Use a whole percent from 1 to 100.", "warn");
      if (kind === "cash" && value > 100000) return toast("Check the amount", "Use a dollar amount up to $100,000.", "warn");
      const active = Boolean(document.getElementById("ts-disc-active")?.checked);
      const codes = tigerStoreDiscountCodes(s2);
      const existing = id ? codes.find((c) => String(c.id) === String(id)) : null;
      const dup = codes.find((c) => c !== existing && c.code === raw);
      if (dup) return toast("Code already exists", `${raw} is already a discount code. Use another code.`, "warn");
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      if (existing) {
        existing.code = raw;
        existing.kind = kind;
        existing.value = value;
        existing.active = active;
        existing.updatedAt = nowIso;
      } else {
        codes.push({ id: uid("TSD"), code: raw, kind, value, active, uses: 0, lastUsedAt: "", createdAt: nowIso, updatedAt: nowIso });
      }
      addAudit({ action: existing ? "Store discount saved" : "Store discount added", subject: raw, outcome: `${raw} \xB7 ${tigerStoreDiscountCodeText({ kind, value })} \xB7 ${active ? "active at checkout" : "turned off"}` });
      if (save() === false) return toast("Could not save the code", "Free a little space on this device and try again.", "warn");
      closeModal();
      toast(existing ? "Discount code saved" : "Discount code added", `${raw} \xB7 ${tigerStoreDiscountCodeText({ kind, value })} \xB7 ${active ? "active at checkout" : "turned off"}. Buyers type it in the cart.`, "ok");
    },
    "tiger-store-discount-apply": () => {
      const s2 = get();
      const typed = val("ts-discount-code").trim().toUpperCase();
      if (!typed) return toast("Type a discount code", "Type the code from the office, for example CREW10.", "info");
      const totals = tigerStoreCartTotals(s2);
      const tryRow = tigerStoreDiscountForCash(typed, totals.cashBeforeCode, s2);
      if (!tryRow.ok) return toast("Discount code not applied", tryRow.message || "Check the code and try again.", "warn");
      tigerStoreSetCartCode(typed, s2);
      if (save() === false) return toast("Could not save the code", "Free a little space on this device and try again.", "warn");
      tigerStorePaintCartTotals(s2);
      toast("Discount code applied", `${tryRow.code}: ${tryRow.label}. You save ${money(tryRow.saving)}.`, "ok");
    },
    "tiger-store-discount-remove": () => {
      const s2 = get();
      tigerStoreSetCartCode("", s2);
      save();
      tigerStorePaintCartTotals(s2);
      toast("Discount code removed", "The cart total is back to the regular price.", "info");
    },
    "tiger-store-item-new": () => {
      if (get().role !== "admin") return toast("Only the administrator can add items", "Ask the office to add a store item.", "warn");
      tigerStoreOpenItemForm(null);
    },
    "tiger-store-item-ai-fill": async () => {
      if (get().role !== "admin") return toast("Only the administrator can write store text", "Ask the office to fill in the store item.", "warn");
      const btn = document.getElementById("ts-item-ai-fill");
      if (btn && btn.disabled) return;
      const read = (id) => String(document.getElementById(id)?.value || "").trim();
      const name = read("ts-item-name");
      const category = read("ts-item-category");
      const description = read("ts-item-description");
      const specs = read("ts-item-specs");
      if (name.length < 2 && description.length < 2) {
        return toast("Type the item name first", "Write a few words such as Tiger striped hoodie, then press AI fills the text.", "info");
      }
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Writing the text\u2026";
      }
      try {
        const res = await fetch("./api/store-ai", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name, category, description, specs, hint: description })
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data || !data.ok || !data.fields) {
          return toast("AI could not fill the text", String(data?.error || "Try again in a moment, or type the text by hand."), "warn");
        }
        const f = data.fields;
        const setField = (id, value) => {
          const el = document.getElementById(id);
          if (el && typeof value === "string" && value.trim()) el.value = value.trim();
        };
        setField("ts-item-name", f.name);
        if (f.category) {
          const sel = document.getElementById("ts-item-category");
          if (sel && [...sel.options].some((o) => o.value === f.category)) sel.value = f.category;
        }
        setField("ts-item-description", f.description);
        const specText = Array.isArray(f.specs) ? f.specs.filter(Boolean).join("\n") : String(f.specs || "").trim();
        if (specText) setField("ts-item-specs", specText);
        if (!read("ts-item-male-sizes")) setField("ts-item-male-sizes", f.maleSizes);
        if (!read("ts-item-female-sizes")) setField("ts-item-female-sizes", f.femaleSizes);
        toast("AI filled the store text", "Check the name, description and specs, then save the item.", "ok");
      } catch (err) {
        toast("AI could not fill the text", "Check the connection and try again, or type the text by hand.", "warn");
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.textContent = "AI fills the text";
        }
      }
    },
    "tiger-store-item-edit": (id) => {
      if (get().role !== "admin") return toast("Only the administrator can edit items", "Ask the office to change a store price.", "warn");
      const item = tigerStoreItemById(id);
      if (!item) return toast("Item not found", "That item is no longer in the store list.", "warn");
      tigerStoreOpenItemForm(item);
    },
    "tiger-store-item-photo-clear": () => {
      const hid = document.getElementById("ts-item-photo-data");
      if (hid) hid.value = "";
      const prev = document.getElementById("ts-item-photo-preview");
      if (prev) prev.innerHTML = `<span class="tiny dim">No photo yet.</span>`;
    },
    "tiger-store-item-extra-photo-remove": (id) => {
      const idx = Number(id);
      const list = tsItemFormExtraPhotos();
      if (!Number.isFinite(idx) || idx < 0 || idx >= list.length) return;
      list.splice(idx, 1);
      tigerStorePaintExtraPhotos(list);
    },
    "tiger-store-photo-open": (id, el) => {
      /* A swipe on the main photo changes the picture; it must not open the zoom. */
      if (tsProductSwipeAt) {
        const fresh = Date.now() - tsProductSwipeAt < 700;
        tsProductSwipeAt = 0;
        if (fresh && document.getElementById("ts-product-gallery")) return;
      }
      const item = tigerStoreItemById(id);
      if (!item) return;
      const gallery = tsItemGallery(item);
      /* Use the photo showing on the page, so a redraw can never reset the
         zoom to the cover after a thumbnail was picked. */
      const showing = document.getElementById("ts-product-main-photo")?.getAttribute("src") || "";
      const showingIdx = showing ? gallery.indexOf(showing) : -1;
      const pick = showingIdx >= 0
        ? showingIdx
        : Math.max(0, Math.min(gallery.length - 1, Number(el && el.dataset && el.dataset.photoIndex) || 0));
      const photoSrc = gallery[pick] || "";
      if (!photoSrc) return;
      openModal({
        title: item.name || "Tiger Striped Store item",
        subtitle: "Product detail \xB7 Zoom",
        action: "",
        wide: true,
        hideCancel: true,
        body: `<div class="ts-zoom">
          <div class="ts-zoom-stage" id="ts-zoom-stage" tabindex="0" role="group" aria-label="Zoom and drag the product photo">
            <img class="ts-store-photo-full" id="ts-photo-zoom-img" src="${esc(photoSrc)}" alt="${esc(item.name || "Tiger Striped item")}" draggable="false" loading="lazy" decoding="async">
          </div>
          <div class="ts-zoom-bar">
            <button type="button" class="btn sm ts-zoom-btn" data-action="tiger-store-zoom-out" id="ts-zoom-out" aria-label="Zoom out">\u2212</button>
            <span class="ts-zoom-label" id="ts-zoom-label" aria-live="polite">100%</span>
            <button type="button" class="btn sm ts-zoom-btn" data-action="tiger-store-zoom-in" id="ts-zoom-in" aria-label="Zoom in">+</button>
            <button type="button" class="btn sm ghost ts-zoom-btn" data-action="tiger-store-zoom-reset" id="ts-zoom-reset" disabled>Reset</button>
          </div>
          <div class="ts-zoom-hint">Tap or click the photo to zoom in. Drag to move around the detail.</div>
        </div>`
      });
      const dialog = document.querySelector("#modal-root .modal");
      if (dialog) dialog.classList.add("ts-zoom-modal");
      tsPhotoZoom.scale = 1;
      tsPhotoZoom.x = 0;
      tsPhotoZoom.y = 0;
      tsPhotoZoom.moved = false;
      tsPhotoZoom.drag = null;
      tigerStoreZoomPaint();
      const stage = document.getElementById("ts-zoom-stage");
      if (!stage) return;
      const zoomAt = (clientX, clientY) => {
        const r = stage.getBoundingClientRect();
        const dx = clientX - (r.left + r.width / 2);
        const dy = clientY - (r.top + r.height / 2);
        tsPhotoZoom.scale = 2.6;
        tsPhotoZoom.x = dx * (1 - tsPhotoZoom.scale);
        tsPhotoZoom.y = dy * (1 - tsPhotoZoom.scale);
        tigerStoreZoomPaint();
      };
      stage.addEventListener("click", (e) => {
        if (tsPhotoZoom.moved) {
          tsPhotoZoom.moved = false;
          return;
        }
        if (tsPhotoZoom.scale > 1.05) tigerStoreZoomReset();
        else zoomAt(e.clientX, e.clientY);
      });
      stage.addEventListener("pointerdown", (e) => {
        if (tsPhotoZoom.scale <= 1.05) return;
        tsPhotoZoom.drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, bx: tsPhotoZoom.x, by: tsPhotoZoom.y, moved: false };
        try {
          stage.setPointerCapture(e.pointerId);
        } catch {}
      });
      stage.addEventListener("pointermove", (e) => {
        const d = tsPhotoZoom.drag;
        if (!d || d.id !== e.pointerId) return;
        const dx = e.clientX - d.sx;
        const dy = e.clientY - d.sy;
        if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
        tsPhotoZoom.x = d.bx + dx;
        tsPhotoZoom.y = d.by + dy;
        tsPhotoZoom.moved = d.moved;
        tigerStoreZoomPaint();
      });
      const endDrag = (e) => {
        const d = tsPhotoZoom.drag;
        if (!d || d.id !== e.pointerId) return;
        tsPhotoZoom.moved = d.moved;
        tsPhotoZoom.drag = null;
        try {
          stage.releasePointerCapture(e.pointerId);
        } catch {}
      };
      stage.addEventListener("pointerup", endDrag);
      stage.addEventListener("pointercancel", endDrag);
      stage.addEventListener("keydown", (e) => {
        if (e.key === "+" || e.key === "=") {
          e.preventDefault();
          tigerStoreZoomBy(0.35);
        } else if (e.key === "-") {
          e.preventDefault();
          tigerStoreZoomBy(-0.35);
        } else if (e.key === "0") {
          e.preventDefault();
          tigerStoreZoomReset();
        }
      });
    },
    "tiger-store-zoom-in": () => tigerStoreZoomBy(0.35),
    "tiger-store-zoom-out": () => tigerStoreZoomBy(-0.35),
    "tiger-store-zoom-reset": () => tigerStoreZoomReset(),
    "tiger-store-item-save": async () => {
      const s2 = get();
      if (s2.role !== "admin") {
        closeModal();
        return toast("Only the administrator can save items", "Ask the office to change the store.", "warn");
      }
      const itemId = val("ts-item-id");
      const name = val("ts-item-name");
      if (name.length < 2) return toast("Name the item", "Type the item name.", "warn");
      const priceCheck = tsItemPriceInput(val("ts-item-price"));
      if (!priceCheck.ok) return toast("Check the dollar price", "Use a dollar amount of 0 or more, or leave it blank.", "warn");
      const xpCheck = tsItemXpInput(val("ts-item-xp"));
      if (!xpCheck.ok) return toast("Check the XP price", "Use a whole number of XP, 0 or more, or leave it blank.", "warn");
      const stockCheck = tsItemStockInput(val("ts-item-stock"));
      if (!stockCheck.ok) return toast("Check the stock count", "Use a whole number of 0 or more, or leave it blank for not counted.", "warn");
      const reorderCheck = tsItemReorderInput(val("ts-item-reorder"));
      if (!reorderCheck.ok) return toast("Check the reorder point", "Use a whole number of 1 or more, or leave it blank to use the suggestion.", "warn");
      const lowLevelCheck = tsItemLowLevelInput(val("ts-item-low-level"));
      if (!lowLevelCheck.ok) return toast("Check the low-stock level", "Use a whole number from 1 to 999, or leave it blank to use 3.", "warn");
      const category = TS_STORE_CATEGORIES.includes(val("ts-item-category")) ? val("ts-item-category") : "Other";
      const description = String(val("ts-item-description") || "").trim().slice(0, 600);
      const male = tsItemSizes("ts-item-male-sizes");
      const female = tsItemSizes("ts-item-female-sizes");
      const sizeGroups = { Male: male.length ? male : ["One size"], Female: female.length ? female : ["One size"] };
      const specs = tsItemSpecs({ specs: val("ts-item-specs") });
      const extraPhotos = tsItemFormExtraPhotos();
      const rawPhoto = String(val("ts-item-photo-data") || "").trim();
      const photo = tsStorePhotoOk(rawPhoto);
      const data = tigerStoreData(s2);
      const existing = itemId ? tigerStoreItemById(itemId, s2) : null;
      const beforeStock = existing ? tigerStoreStock(existing.stock) : null;
      if (itemId && !existing) {
        closeModal();
        return toast("Item not found", "That item is no longer in the store list.", "warn");
      }
      if (existing) {
        existing.name = name.slice(0, 90);
        existing.category = category;
        existing.description = description;
        existing.price = priceCheck.value;
        existing.xp = xpCheck.value;
        existing.stock = stockCheck.value;
        existing.reorderPoint = reorderCheck.value;
        existing.lowStockAt = lowLevelCheck.value;
        existing.photo = photo;
        existing.photoRemoved = !photo;
        existing.photos = extraPhotos;
        existing.specs = specs;
        existing.sizeGroups = sizeGroups;
        existing.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        addAudit({ action: "Store item edited", subject: existing.id, outcome: `${existing.name} \xB7 $${existing.price == null ? "not set" : existing.price} \xB7 XP ${existing.xp == null ? "not set" : existing.xp} \xB7 stock ${existing.stock == null ? "not counted" : existing.stock}${existing.photo ? " \xB7 photo" : ""}${specs.length ? ` \xB7 ${specs.length} specs` : ""}${extraPhotos.length ? ` \xB7 ${extraPhotos.length} more photo${extraPhotos.length === 1 ? "" : "s"}` : ""}` });
      } else {
        const item = {
          id: uid("TSI"),
          name: name.slice(0, 90),
          category,
          description,
          price: priceCheck.value,
          xp: xpCheck.value,
          stock: stockCheck.value,
          reorderPoint: reorderCheck.value,
          lowStockAt: lowLevelCheck.value,
          photo,
          photos: extraPhotos,
          specs,
          sizeGroups,
          active: true,
          addedAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        data.items.push(item);
        addAudit({ action: "Store item added", subject: item.id, outcome: `${item.name} \xB7 $${item.price == null ? "not set" : item.price} \xB7 XP ${item.xp == null ? "not set" : item.xp} \xB7 stock ${item.stock == null ? "not counted" : item.stock}${item.photo ? " \xB7 photo" : ""}` });
      }
      const raised = Boolean(existing) && beforeStock !== null && beforeStock <= 0 && stockCheck.value !== null && stockCheck.value > 0;
      save();
      closeModal();
      const notice = raised ? await tigerStoreNotifyBackInStock(existing) : { sent: 0, failed: 0, waiting: 0 };
      const backNote = notice.sent ? ` \xB7 ${notice.sent} back-in-stock email${notice.sent === 1 ? "" : "s"} sent` : notice.failed ? ` \xB7 ${notice.failed} back-in-stock email${notice.failed === 1 ? "" : "s"} failed` : "";
      toast(existing ? "Store item saved" : "Item added to the store", `${name} \xB7 ${priceCheck.value ? money(priceCheck.value) : "$ not set"} \xB7 ${xpCheck.value ? `${numFmt(xpCheck.value)} XP` : "XP not set"}${stockCheck.value === null ? "" : ` \xB7 ${numFmt(stockCheck.value)} in stock`}${backNote}`, "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "tiger-store-price-guide": () => {
      if (get().role !== "admin") return toast("Only the administrator can set prices", "Ask the office to set store prices.", "warn");
      const missing = tigerStoreMissingPriceItems(get());
      if (!missing.length) return toast("All prices are set", "Every store item has a dollar price and an XP price.", "ok");
      tigerStoreOpenPricePrompt(missing[0], 0, missing.length);
    },
    "tiger-store-price-save": () => {
      const s2 = get();
      if (s2.role !== "admin") {
        closeModal();
        return toast("Only the administrator can set prices", "Ask the office to set store prices.", "warn");
      }
      const item = tigerStoreItemById(val("ts-price-item-id"), s2);
      if (!item) {
        closeModal();
        return toast("Item not found", "That item is no longer in the store list.", "warn");
      }
      const priceCheck = tsItemPriceInput(val("ts-item-price"));
      if (!priceCheck.ok) return toast("Check the dollar price", "Use a dollar amount of 0 or more, or leave it blank.", "warn");
      const xpCheck = tsItemXpInput(val("ts-item-xp"));
      if (!xpCheck.ok) return toast("Check the XP price", "Use a whole number of XP, 0 or more, or leave it blank.", "warn");
      if (priceCheck.value === null && xpCheck.value === null) return toast("Add a price", "Set a dollar price or an XP price for this item before saving.", "warn");
      item.price = priceCheck.value;
      item.xp = xpCheck.value;
      item.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      addAudit({ action: "Store price set", subject: item.id, outcome: `${item.name} \xB7 $${item.price == null ? "not set" : item.price} \xB7 XP ${item.xp == null ? "not set" : item.xp}` });
      save();
      const missing = tigerStoreMissingPriceItems(get());
      if (missing.length) {
        toast("Price saved", `${item.name} saved. Next: ${missing[0].name}.`, "ok");
        tigerStoreOpenPricePrompt(missing[0], 0, missing.length);
      } else {
        closeModal();
        toast("All store prices are set", "Every Tiger Striped Store item now has its dollar and XP price.", "ok");
      }
    },
    "tiger-store-item-toggle": (id) => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Only the administrator can change the store", "Ask the office to take an item off the shelf.", "warn");
      const item = tigerStoreItemById(id, s2);
      if (!item) return toast("Item not found", "That item is no longer in the store list.", "warn");
      const off = item.active !== false;
      item.active = !off;
      if (off) item.removedAt = (/* @__PURE__ */ new Date()).toISOString();
      else item.restoredAt = (/* @__PURE__ */ new Date()).toISOString();
      addAudit({ action: off ? "Store item taken off" : "Store item restored", subject: item.id, outcome: item.name });
      save();
      toast(off ? "Item taken off the store" : "Item back on the store shelf", off ? `${item.name} is hidden from the storefront. Past orders stay in the list.` : `${item.name} is available to buy again.`, "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "tiger-store-order-paid": (id) => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Only the administrator can record payments", "Ask the office to mark store payments received.", "warn");
      const order = tigerStoreData(s2).orders.find((o) => o && String(o.id) === String(id || ""));
      if (!order) return toast("Order not found", "That store order is no longer in the list.", "warn");
      if (order.pay === "xp" || Number(order.amountDue) <= 0) return toast("Nothing to collect", "This order has no cash due.", "info");
      if (order.paidAt) return toast("Payment already recorded", "This order is already marked paid.", "info");
      if (order.status === "Returned") return toast("Order was returned", "A returned order does not take payment.", "warn");
      const due = round2(Number(order.amountDue) || 0);
      const now = (/* @__PURE__ */ new Date()).toISOString();
      order.paidAt = now;
      order.paymentStatus = "Paid";
      order.paymentReceivedBy = tigerStoreMe(s2).email || "admin";
      if (typeof creditCompanyFunds === "function") creditCompanyFunds(due, `Store order payment \xB7 ${order.id}`, { kind: "store-ar", base: due, gst: 0 });
      addAudit({ action: "Store payment recorded", subject: order.id, outcome: `${order.itemName || "Store order"} \xB7 ${money(due)} received \xB7 ${order.paymentMethod || "delivery"}` });
      save();
      if (typeof reconcile === "function") reconcile();
      toast("Store payment recorded", `${money(due)} received for ${order.id}. The books moved it from receivable to cash.`, "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "tiger-store-order-mail": (id) => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Only the administrator can mark orders mailed", "Ask the office to update mail status.", "warn");
      const order = tigerStoreData(s2).orders.find((o) => o && String(o.id) === String(id || ""));
      if (!order) return toast("Order not found", "That store order is no longer in the list.", "warn");
      tigerStoreOpenMailPrompt(order);
    },
    "tiger-store-order-mail-save": () => {
      const s2 = get();
      if (s2.role !== "admin") {
        closeModal();
        return toast("Only the administrator can mark orders mailed", "Ask the office to update mail status.", "warn");
      }
      const order = tigerStoreData(s2).orders.find((o) => o && String(o.id) === String(val("ts-mail-order-id")));
      if (!order) {
        closeModal();
        return toast("Order not found", "That store order is no longer in the list.", "warn");
      }
      const tracking = String(val("ts-track-number") || "").trim().slice(0, 80);
      if (tracking && !/^[A-Za-z0-9][A-Za-z0-9 .\-]{2,79}$/.test(tracking)) return toast("Check the tracking number", "Use letters, numbers, spaces or dashes, at least 3 characters. Leave it blank to mark the order mailed without a tracking number.", "warn");
      const wasMailed = order.status === "Mailed";
      order.trackingNumber = tracking;
      if (!wasMailed) {
        order.status = "Mailed";
        order.mailedAt = (/* @__PURE__ */ new Date()).toISOString();
      }
      order.trackingUpdatedAt = (/* @__PURE__ */ new Date()).toISOString();
      addAudit({ action: wasMailed ? "Store order tracking updated" : "Store order mailed", subject: order.id, outcome: `${order.itemName} \xB7 mailed to ${order.shipTo?.street || ""}, ${order.shipTo?.city || ""}${tracking ? ` \xB7 tracking ${tracking}` : " \xB7 no tracking number"}` });
      save();
      closeModal();
      toast(wasMailed ? "Tracking saved" : "Order marked mailed", `${order.itemName}${tracking ? ` \xB7 tracking ${tracking}` : " \xB7 no tracking number yet"}.`, "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "tiger-store-order-return-open": (id) => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Only the administrator can mark orders returned", "Ask the office to update the order.", "warn");
      const order = tigerStoreData(s2).orders.find((o) => o && String(o.id) === String(id || ""));
      if (!order) return toast("Order not found", "That store order is no longer in the list.", "warn");
      if (order.status === "Returned") return toast("Already returned", "This order is already marked returned and its stock is back on the shelf.", "info");
      tigerStoreOpenReturnPrompt(order);
    },
    "tiger-store-order-return-save": async () => {
      const s2 = get();
      if (s2.role !== "admin") {
        closeModal();
        return toast("Only the administrator can mark orders returned", "Ask the office to update the order.", "warn");
      }
      const data = tigerStoreData(s2);
      const order = data.orders.find((o) => o && String(o.id) === String(val("ts-return-order-id")));
      if (!order) {
        closeModal();
        return toast("Order not found", "That store order is no longer in the list.", "warn");
      }
      if (order.status === "Returned") {
        closeModal();
        return toast("Already returned", "This order is already marked returned.", "info");
      }
      const reason = String(val("ts-return-reason") || "").trim();
      if (!tigerStoreReturnReasons.includes(reason)) return toast("Pick a reason", "Choose why the order was returned before saving.", "warn");
      const note = String(val("ts-return-note") || "").trim().slice(0, 200);
      const qty = Math.max(1, Number(order.qty) || 1);
      const item = (data.items || []).find((i) => i && String(i.id) === String(order.itemId || ""));
      const prevOrder = { ...order };
      const prevItemStock = item ? item.stock : void 0;
      const countedAtSale = order.stockCountedAtSale === true;
      let beforeStock = null;
      let afterStock = null;
      let restocked = 0;
      if (item && countedAtSale) {
        beforeStock = tigerStoreStock(item.stock);
        if (beforeStock !== null) {
          afterStock = beforeStock + qty;
          item.stock = afterStock;
          restocked = qty;
        }
      }
      order.status = "Returned";
      order.returnedAt = (/* @__PURE__ */ new Date()).toISOString();
      order.returnReason = reason;
      order.returnNote = note;
      order.restockedQty = restocked;
      order.stockBeforeReturn = beforeStock;
      order.stockAfterReturn = afterStock;
      let creditRefund = null;
      if (Number(order.creditUsed) > 0 && order.buyerEmail) {
        creditRefund = tigerStoreCreditMove(s2, order.buyerEmail, Number(order.creditUsed), { kind: "order-refund", orderId: order.id, note: `Credit back for returned order ${order.id}`, by: "store", at: order.returnedAt });
        if (!creditRefund.ok) {
          Object.keys(order).forEach((key) => { if (!(key in prevOrder)) delete order[key]; });
          Object.assign(order, prevOrder);
          if (item) item.stock = prevItemStock;
          return toast("Store credit not refunded", creditRefund.error || "The store credit could not be returned.", "warn");
        }
      }
      addAudit({ action: "Store order returned", subject: order.id, outcome: `${order.itemName} \xB7 ${reason}${note ? ` \xB7 ${note}` : ""} \xB7 ${restocked ? `stock back to ${afterStock}` : "stock not counted"}` });
      const raised = Boolean(item) && beforeStock !== null && beforeStock <= 0 && afterStock !== null && afterStock > 0;
      if (save() === false) {
        Object.keys(order).forEach((key) => { if (!(key in prevOrder)) delete order[key]; });
        Object.assign(order, prevOrder);
        if (item) item.stock = prevItemStock;
        if (creditRefund) tigerStoreCreditUndo(s2, creditRefund);
        return toast("Could not save the return", "Free a little space on this device and try again.", "warn");
      }
      if (order.paidAt && Number(order.amountDue) > 0 && typeof creditCompanyFunds === "function") creditCompanyFunds(-Number(order.amountDue), `Store refund \xB7 ${order.id}`, { kind: "store-refund", base: Number(order.amountDue), gst: 0 });
      if (typeof reconcile === "function") reconcile();
      closeModal();
      const notice = raised ? await tigerStoreNotifyBackInStock(item) : { sent: 0, failed: 0, waiting: 0 };
      const backNote = notice.sent ? ` ${notice.sent} back-in-stock email${notice.sent === 1 ? "" : "s"} sent.` : "";
      toast("Order marked returned", `${order.itemName} \xB7 ${reason}. ${restocked ? `Stock is back to ${afterStock}.` : "Stock was not counted at sale, so nothing was added back."}${backNote}`, "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "tiger-store-receipt-open": (id) => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Only the administrator can email receipts", "Ask the office to send a receipt.", "warn");
      const order = tigerStoreData(s2).orders.find((o) => o && String(o.id) === String(id || ""));
      if (!order) return toast("Order not found", "That store order is no longer in the list.", "warn");
      openModal({
        title: "Email order receipt",
        subtitle: `${order.qty > 1 ? `${order.qty} \xD7 ` : ""}${order.itemName} \xB7 ${order.id}`,
        submitLabel: "Send receipt",
        action: "tiger-store-receipt-send",
        body: `<input type="hidden" id="ts-receipt-order-id" value="${esc(order.id)}">
        ${field({ label: "Send the receipt to", id: "ts-receipt-email", type: "email", value: order.buyerEmail || "", placeholder: "name@example.com", hint: "The buyer's account email is filled in. Change it if the receipt should go somewhere else." })}
        <div class="receipt mt12">
          ${kv("Items", `${order.qty > 1 ? `${order.qty} \xD7 ` : ""}${esc(order.itemName || "Item")}`)}
          ${kv("Options", `${esc(order.gender || "")} \xB7 ${esc(order.size || "")}`)}
          ${order.pay === "xp" ? kv("Paid", `${numFmt(order.xpSpent)} XP`) : `${kv("Subtotal", money(round2(Number(order.subtotal) || (Number(order.unitPrice) || 0) * Math.max(1, Number(order.qty) || 1))))}${Number(order.bundleSave) > 5e-3 ? kv("Bundle saving", `\u2212${money(order.bundleSave)}${order.bundleDeal ? ` \xB7 ${esc(order.bundleDeal)}` : ""}`) : ""}${Number(order.discountSave) > 0 && order.discountCode ? kv("Discount code", `${esc(order.discountCode)}${order.discountLabel ? ` \xB7 ${esc(order.discountLabel)}` : ""} \xB7 \u2212${money(order.discountSave)}`) : ""}${Number(order.creditUsed) > 5e-3 ? kv("Store credit applied", `\u2212${money(order.creditUsed)}`) : ""}${kv("Total", money(order.amountDue))}${kv(tigerStoreOrderIsPaid(order) ? "Paid" : "Payment", esc(tigerStoreOrderPaySummary(order)))}`}
          ${order.gift ? `${kv("Gift", "Yes")}${order.giftMessage ? kv("Gift message", esc(order.giftMessage)) : ""}` : ""}
          ${kv("Mail to", esc([order.shipTo?.name, order.shipTo?.street, order.shipTo?.city, order.shipTo?.province, order.shipTo?.postal].filter(Boolean).join(", ")))}
          ${kv("Status", esc(order.status || "To mail"))}
        </div>
        <div class="note mt12">${icon("mail")} The email includes this order, the total and the delivery address. Sent receipts are noted on the order.</div>`
      });
      tigerStoreModalBright();
    },
    "tiger-store-receipt-send": async () => {
      const s2 = get();
      if (s2.role !== "admin") {
        closeModal();
        return toast("Only the administrator can email receipts", "Ask the office to send a receipt.", "warn");
      }
      const order = tigerStoreData(s2).orders.find((o) => o && String(o.id) === String(val("ts-receipt-order-id")));
      if (!order) {
        closeModal();
        return toast("Order not found", "That store order is no longer in the list.", "warn");
      }
      const to = val("ts-receipt-email").toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return toast("Check the email address", "Type an email address like name@example.com.", "warn");
      const sent = await tigerStoreEmailOrders([order], "receipt", to);
      if (!sent.ok) {
        const why = sent.reason === "placeholder" ? "Use a real email address, not an example address." : sent.reason === "not-configured" ? "Email is not set up on this site yet." : "Check the email setup and try again.";
        return toast("Receipt not sent", why, "warn");
      }
      addAudit({ action: "Store receipt emailed", subject: order.id, outcome: `${order.itemName} \xB7 receipt to ${to}` });
      save();
      closeModal();
      toast("Receipt emailed", `${order.itemName} receipt sent to ${to}.`, "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    }
  };
  /* Pick a photo on the product page: a thumbnail or a phone swipe switches the
     main photo, the zoom button and the counter. No redraw, so the picked photo stays put. */
  var tsProductShowPhoto = (index) => {
    const thumbs = [...document.querySelectorAll("#ts-product-gallery .ts-product-thumb")];
    const main = document.getElementById("ts-product-main-photo");
    if (!main || !thumbs.length) return;
    const n = thumbs.length;
    const i = ((Math.round(Number(index) || 0) % n) + n) % n;
    const thumb = thumbs[i];
    const src = thumb.querySelector("img")?.getAttribute("src") || "";
    if (!src) return;
    main.src = src;
    const zoom = document.getElementById("ts-product-zoom-btn");
    if (zoom) {
      zoom.dataset.photoIndex = String(i);
      tsProductPhotoPick = { id: zoom.dataset.id || "", index: i };
    }
    thumbs.forEach((b) => {
      const on = b === thumb;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    const count = document.getElementById("ts-product-photo-count");
    if (count) count.textContent = `${i + 1} / ${n}`;
  };
  document.addEventListener("click", (e) => {
    const thumb = e.target && e.target.closest ? e.target.closest(".ts-product-thumb") : null;
    if (!thumb) return;
    e.preventDefault();
    tsProductShowPhoto(Number(thumb.dataset.photoThumb) || 0);
  });
  /* A phone swipe across the main photo turns to the next or previous photo. */
  var tsProductSwipe = null;
  var tsProductSwipeAt = 0;
  document.addEventListener("pointerdown", (e) => {
    const btn = e.target && e.target.closest ? e.target.closest("#ts-product-zoom-btn") : null;
    if (!btn || e.pointerType === "mouse") return;
    tsProductSwipe = { id: e.pointerId, x: e.clientX, y: e.clientY };
  }, true);
  document.addEventListener("pointerup", (e) => {
    if (!tsProductSwipe || tsProductSwipe.id !== e.pointerId) return;
    const s = tsProductSwipe;
    tsProductSwipe = null;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
    const thumbs = document.querySelectorAll("#ts-product-gallery .ts-product-thumb");
    if (thumbs.length < 2) return;
    const zoom = document.getElementById("ts-product-zoom-btn");
    const cur = Math.max(0, Number(zoom && zoom.dataset.photoIndex) || 0);
    tsProductShowPhoto(cur + (dx < 0 ? 1 : -1));
    tsProductSwipeAt = Date.now();
  }, true);
  document.addEventListener("pointercancel", () => { tsProductSwipe = null; }, true);
  document.addEventListener("click", (e) => {
    if (!tsProductSwipeAt) return;
    const btn = e.target && e.target.closest ? e.target.closest("#ts-product-zoom-btn") : null;
    if (!btn) return;
    if (Date.now() - tsProductSwipeAt > 700) { tsProductSwipeAt = 0; return; }
    tsProductSwipeAt = 0;
    e.preventDefault();
    e.stopPropagation();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
  }, true);
  /* Changing Male/Female on a store card swaps the size dropdown to that
     gender's size list. Picking a photo in the store item form shrinks it and
     fills the preview and hidden photo field. */
  document.addEventListener("change", (e) => {
    if (e.target && e.target.id === "ts-use-credit") {
      tsCartUseCredit = Boolean(e.target.checked);
      tigerStorePaintCartTotals(get());
      return;
    }
    if (e.target && e.target.id === "ts-use-xp-super") {
      tsCartSuperUpgrade = Boolean(e.target.checked);
      tigerStorePaintCartTotals(get());
      return;
    }
    if (e.target && e.target.id === "ts-gift-tick") {
      const on = Boolean(e.target.checked);
      const box = document.getElementById("ts-gift-box");
      const wrap = document.getElementById("ts-gift-msg-wrap");
      if (box) box.dataset.gift = on ? "1" : "0";
      if (wrap) wrap.hidden = !on;
      return;
    }
    if (e.target && e.target.id === "ts-hist-weeks") {
      const s2 = get();
      if (s2.role !== "admin") {
        e.target.value = String(tigerStoreData(s2).stockHistoryWeeks || 4);
        return toast("Only the administrator can change stock history", "Ask the office to change the stock history length.", "warn");
      }
      const tstore = tigerStoreData(s2);
      const n = Number(e.target.value);
      tstore.stockHistoryWeeks = TS_STOCK_HISTORY_LENGTHS.includes(n) ? n : 4;
      addAudit({ action: "Store stock history length changed", subject: "Tiger Striped Store", outcome: `${tstore.stockHistoryWeeks} weeks` });
      save();
      window.dispatchEvent(new HashChangeEvent("hashchange"));
      return;
    }
    if (e.target && e.target.id === "ts-store-sort") {
      tsStoreUi.sort = tsStoreSortId(String(e.target.value || ""));
      window.dispatchEvent(new HashChangeEvent("hashchange"));
      return;
    }
    if (e.target && e.target.id === "ts-saved-address") {
      const row = tigerStoreSavedAddressById(e.target.value);
      if (row) {
        [["ts-ship-name", row.name], ["ts-ship-street", row.street], ["ts-ship-city", row.city], ["ts-ship-province", row.province], ["ts-ship-postal", row.postal], ["ts-ship-phone", row.phone]].forEach(([id, value]) => {
          const el = document.getElementById(id);
          if (el) el.value = value || "";
        });
        toast("Saved address used", `${row.label ? `${row.label}: ` : ""}${row.name}, ${row.street}, ${row.city}.`, "info");
      }
      return;
    }
    if (e.target && e.target.id === "ts-save-address-tick") {
      const wrap = document.getElementById("ts-save-address-wrap");
      if (wrap) wrap.hidden = !e.target.checked;
      return;
    }
    const pick = e.target && e.target.closest ? e.target.closest("select.ts-gender") : null;
    if (pick) {
      const item = tigerStoreItemById(pick.dataset.itemId);
      const card = pick.closest("[data-store-item]");
      const sizeSel = card?.querySelector("select.ts-size");
      if (!item || !sizeSel) return;
      const sizes = tigerStoreSizeOptions(item, pick.value);
      sizeSel.innerHTML = sizes.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join("");
      return;
    }
    if (e.target && e.target.id === "ts-item-photo") {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      shrinkPhotoFile(file, { maxEdge: 1400, maxBytes: 36e4 }).then((data) => {
        if (!data) return toast("Photo not used", "Pick a JPG, PNG, WebP or GIF picture.", "warn");
        const hid = document.getElementById("ts-item-photo-data");
        if (hid) hid.value = data;
        const prev = document.getElementById("ts-item-photo-preview");
        if (prev) prev.innerHTML = `<img class="ts-store-photo-preview" src="${esc(data)}" alt="Store item photo" loading="lazy" decoding="async">`;
      }).catch(() => null);
      return;
    }
    if (e.target && e.target.id === "ts-item-photos") {
      const files = [...(e.target.files || [])].slice(0, 8);
      if (!files.length) return;
      const have = tsItemFormExtraPhotos();
      const room = Math.max(0, 4 - have.length);
      if (!room) {
        toast("Photo limit", "An item can have 4 more photos. Remove one first.", "warn");
        e.target.value = "";
        return;
      }
      const picked = files.slice(0, room);
      const input = e.target;
      Promise.all(picked.map((file) => shrinkPhotoFile(file, { maxEdge: 1400, maxBytes: 36e4 }).catch(() => ""))).then((rows) => {
        const next = tsItemFormExtraPhotos();
        rows.forEach((data) => {
          if (data && next.length < 4) next.push(data);
        });
        tigerStorePaintExtraPhotos(next);
        if (input) input.value = "";
        const lost = picked.length - rows.filter(Boolean).length;
        if (lost > 0) toast("Some photos not used", "Only JPG, PNG, WebP or GIF pictures can be added.", "warn");
      }).catch(() => null);
    }
  });
  /* Store search: filter the shelf as the words are typed, so the typing
     cursor stays in the box. Category and sort changes re-render the page. */
  document.addEventListener("input", (e) => {
    if (!e.target || e.target.id !== "ts-store-search") return;
    tsStoreUi.q = String(e.target.value || "").slice(0, 80);
    tigerStoreApplyFilterDom();
  });
  /* Office store admin: one screen for the store office team. It shows the
     shelf counts, low stock, every order that needs action, the full catalogue
     editor, and the store credit and gift card controls. */
  function officeStoreAdminPage() {
    const s2 = get();
    if (s2.role !== "admin") {
      return {
        title: "Office store admin \xB7 Restricted",
        eyebrow: "Tiger Striped Store",
        html: `<div class="page-head"><div><div class="flex gap8 mb6">${badge("Restricted", "muted")}</div><h1>Office store admin</h1><div class="lede">This screen is for the office administrator. Sign in with an administrator account to manage the store.</div></div><div class="actions"><a class="btn ghost" href="#/tiger-store">${icon("star")}Open the store</a></div></div>`
      };
    }
    const data = tigerStoreData(s2);
    const items = Array.isArray(data.items) ? data.items : [];
    const activeItems = items.filter((i) => i && i.active !== false);
    const lowStock = tigerStoreLowStock(items);
    const orders = (Array.isArray(data.orders) ? data.orders : []).filter(Boolean).slice().sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
    const toMail = orders.filter((o) => String(o.status || "") === "To mail").length;
    const sales = tigerStoreSalesSummary(data.orders, "all");
    const openOrders = orders.filter((o) => String(o.status || "") !== "Returned");
    const gearCount = activeItems.filter((i) => String(i.category || "") !== "Gift Cards").length;
    const deviceCount = activeItems.filter((i) => String(i.category || "") === "Devices").length;
    const lowRows = lowStock.length
      ? `<div class="col gap8">${lowStock.map((item) => {
        const st = tigerStoreStock(item.stock);
        const level = tigerStoreLowLevel(item);
        return `<div class="ts-low-row" data-office-low-item="${esc(item.id)}" data-low-stock="${st}"><div><b>${esc(item.name)}</b><div class="tiny dim">${esc(item.category || "Other")} \xB7 ${st <= 0 ? "Sold out" : `${st} left`} \xB7 low level ${level}</div></div><div class="btn-row"><button class="btn xs primary" type="button" data-action="tiger-store-item-edit" data-id="${esc(item.id)}">${icon("plus")}Restock</button></div></div>`;
      }).join("")}</div>`
      : `<div class="small muted">No low-stock items. An item shows here when its stock count is at or below its low-stock level.</div>`;
    const orderRows = orders.length
      ? orders.map((o) => {
        const returned = String(o.status || "") === "Returned";
        const mailed = String(o.status || "") === "Mailed";
        const statusBadge = returned ? badge("Returned", "muted") : mailed ? badge("Mailed", "ok") : badge("To mail", "tiger");
        const isPremiumDevice = o.paymentMethod === "premium-quarter";
        return `<tr data-office-order="${esc(o.id || "")}" data-status="${esc(o.status || "")}" data-pay="${esc(o.pay || "")}">
          <td class="small"><b>${esc(o.id || "")}</b><div class="tiny dim">${esc(o.at ? fmtDate(o.at, true) : "")}</div></td>
          <td class="small">${esc(o.buyerName || "")}<div class="tiny dim">${esc(o.buyerEmail || "")}</div></td>
          <td class="small">${esc(o.itemName || "Item")}${isPremiumDevice ? ` ${badge("Quarter preset", "viking")}` : ""}<div class="tiny dim">${numFmt(o.qty || 1)} \xD7 ${esc(o.category || "Store")}${o.size ? ` \xB7 ${esc(o.size)}` : ""}</div></td>
          <td class="r num">${o.pay === "xp" ? `${numFmt(o.xpSpent || 0)} XP` : money(o.amountDue || 0)}</td>
          <td class="small">${esc(o.paymentStatus || o.payment || "")}${String(o.trackingNumber || "").trim() ? `<div class="tiny ts-order-track">${icon("search")}${esc(o.trackingNumber)}</div>` : ""}</td>
          <td>${statusBadge}</td>
          <td class="right"><div class="btn-row" style="justify-content:flex-end">
            <a class="btn xs ghost ts-track-link" href="${tigerStoreTrackPath(o)}" data-track-order="${esc(o.id || "")}">${icon("search")}Track</a>
            <button class="btn xs ghost" type="button" data-action="tiger-store-receipt-open" data-id="${esc(o.id || "")}">${icon("mail")}Receipt</button>
            ${!returned && o.pay !== "xp" && Number(o.amountDue) > 0 && !o.paidAt ? `<button class="btn xs primary" type="button" data-action="tiger-store-order-paid" data-id="${esc(o.id || "")}">${icon("card")}Payment received</button>` : ""}
            ${!returned ? `<button class="btn xs ghost" type="button" data-action="tiger-store-order-mail" data-id="${esc(o.id || "")}">${icon("mail")}${mailed ? "Edit tracking" : "Mark mailed"}</button><button class="btn xs ghost" type="button" data-action="tiger-store-order-return-open" data-id="${esc(o.id || "")}">${icon("x")}Returned</button>` : ""}
          </div></td>
        </tr>`;
      }).join("")
      : `<tr><td colspan="7"><div class="small muted">No store orders yet. Orders land here the moment a shopper checks out.</div></td></tr>`;
    const catalogueRows = items.map((item) => {
      const off = item.active === false;
      const stock = tigerStoreStock(item.stock);
      return `<tr data-admin-item="${esc(item.id)}" data-office-item="${esc(item.id)}" data-active="${off ? "0" : "1"}" data-stock="${stock === null ? "" : stock}">
        <td class="small"><div class="flex gap8" style="align-items:center">${item.photo ? `<img class="ts-store-thumb" src="${esc(item.photo)}" alt="" loading="lazy" decoding="async">` : ""}<div><b>${esc(item.name)}</b><div class="tiny dim">${esc(item.id)}</div></div></div></td>
        <td class="small">${esc(item.category || "Other")}</td>
        <td class="r num">${tigerStoreCash(item.price) ? money(item.price) : `<span class="tiny dim">Not set</span>`}</td>
        <td class="r num">${tigerStoreXp(item.xp) ? `${numFmt(item.xp)} XP` : `<span class="tiny dim">Not set</span>`}</td>
        <td class="r num">${stock === null ? `<span class="tiny dim">Not counted</span>` : `${numFmt(stock)}${stock <= 0 ? ` ${badge("Sold out", "muted")}` : ""}`}</td>
        <td>${off ? badge("Taken off", "muted") : badge("On shelf", "ok")}</td>
        <td class="right"><div class="btn-row" style="justify-content:flex-end"><button class="btn xs ghost" type="button" data-action="tiger-store-item-edit" data-id="${esc(item.id)}">${icon("settings")}Edit</button><button class="btn xs ${off ? "subtle" : "ghost"}" type="button" data-action="tiger-store-item-toggle" data-id="${esc(item.id)}">${icon(off ? "plus" : "x")}${off ? "Restore" : "Take off"}</button></div></td>
      </tr>`;
    }).join("");
    return {
      title: "Office store admin \xB7 Tiger Striped Store",
      eyebrow: "Tiger Striped Store",
      html: `<div class="ts-store office-store-admin" id="office-store-admin" data-role="admin">
        <div class="page-head">
          <div>
            <div class="flex wrap gap8 mb6">${badge("Office store admin", "viking")}${badge("Administrator only", "muted")}${badge(`${activeItems.length} on sale`, "tiger")}</div>
            <h1>Office store <span>admin</span></h1>
            <div class="lede">Manage the Tiger Striped Store from one office screen. Add and edit items, set prices and stock, restock low items, mark orders mailed or returned, and manage store credit and gift cards. Shoppers see the same stock and order records on the store page.</div>
          </div>
          <div class="actions"><button class="btn primary" type="button" data-action="tiger-store-item-new" id="office-store-add-item">${icon("plus")}Add item</button><a class="btn ghost" href="#/tiger-store" id="office-store-open-store">${icon("star")}Open the store</a><a class="btn ghost" href="#/premium" id="office-store-premium">${icon("card")}Tiger Premium</a></div>
        </div>
        <div class="grid g4 ts-sales-grid mb18" id="office-store-kpis">
          <div class="ts-sale-tile" data-kpi="items"><div class="tiny dim">Items on the shelf</div><div class="ts-sale-num num">${numFmt(activeItems.length)}</div><div class="tiny dim">${numFmt(gearCount)} gear \xB7 ${numFmt(deviceCount)} device${deviceCount === 1 ? "" : "s"}</div></div>
          <div class="ts-sale-tile" data-kpi="low"><div class="tiny dim">Low or sold out</div><div class="ts-sale-num num">${numFmt(lowStock.length)}</div><div class="tiny dim">At or below the low level</div></div>
          <div class="ts-sale-tile" data-kpi="orders"><div class="tiny dim">Orders to mail</div><div class="ts-sale-num num">${numFmt(toMail)}</div><div class="tiny dim">${numFmt(orders.length)} order${orders.length === 1 ? "" : "s"} on file</div></div>
          <div class="ts-sale-tile" data-kpi="sales"><div class="tiny dim">Dollar sales</div><div class="ts-sale-num num">${money(sales.cash)}</div><div class="tiny dim">All time \xB7 ${numFmt(sales.units)} item${sales.units === 1 ? "" : "s"} sold</div></div>
        </div>
        <div class="card mb18" id="office-store-low-stock" data-low-count="${lowStock.length}">
          <div class="card-head"><h3>${icon("alert")}Low stock and restock</h3><div class="right flex gap8 wrap">${lowStock.length ? badge(`${lowStock.length} need stock`, "warn") : badge("Stock is fine", "ok")}<button class="btn sm ghost" type="button" data-action="tiger-store-item-new">${icon("plus")}Add item</button></div></div>
          ${lowRows}
        </div>
        <div class="card mb18" id="office-store-orders" data-orders="${orders.length}" data-open="${openOrders.length}">
          <div class="card-head"><h3>${icon("card")}Orders</h3><div class="right flex gap8 wrap">${badge(`${orders.length} order${orders.length === 1 ? "" : "s"}`, "viking")}${toMail ? badge(`${toMail} to mail`, "tiger") : ""}${badge(`${money(sales.cash)} sales`, "muted")}</div></div>
          <div class="small muted">Mark orders paid, mailed and returned from this table. A returned order puts its stock back on the shelf. Free Quarter preset devices show here as orders with $0 due.</div>
          <div class="tbl-wrap mt12"><table class="tbl compact" id="office-store-orders-table"><thead><tr><th>Order</th><th>Buyer</th><th>Item</th><th class="r">Amount</th><th>Payment</th><th>Status</th><th></th></tr></thead><tbody>${orderRows}</tbody></table></div>
        </div>
        <div class="card mb18" id="tiger-store-admin">
          <div class="card-head"><h3>${icon("settings")}Store catalogue controls</h3><div class="right flex gap8 wrap"><button class="btn sm primary" type="button" data-action="tiger-store-item-new">${icon("plus")}Add item</button>${badge(`${activeItems.length} on the shelf`, "tiger")}</div></div>
          <div class="small muted">Administrator only. Edit the dollar price, XP price, stock count, description, store photo, and Male/Female size lists. Add a new item, or take an item off the store. Stock counts go down on each order; a blank count means not counted.</div>
          <div class="tbl-wrap mt12"><table class="tbl compact" id="office-store-catalogue-table"><thead><tr><th>Item</th><th>Category</th><th class="r">Dollar price</th><th class="r">XP price</th><th class="r">Stock</th><th>Status</th><th></th></tr></thead><tbody>${catalogueRows}</tbody></table></div>
        </div>
        ${typeof tigerStoreAdminCreditsHtml === "function" ? tigerStoreAdminCreditsHtml(s2) : ""}
        <div class="card mt18" id="office-store-more">
          <div class="card-head"><h3>${icon("bill")}More office store tools</h3><div class="right">${badge("On the store page", "muted")}</div></div>
          <div class="small muted">Discount codes, stock history, sales ranges, the monthly report, exports and store governance stay on the store page under the office cards.</div>
          <div class="btn-row mt10"><a class="btn sm ghost" href="#/tiger-store" id="office-store-tools-link">${icon("settings")}Open all store office tools</a><a class="btn sm ghost" href="#/premium" id="office-store-premium-link">${icon("star")}View Tiger Premium</a></div>
        </div>
      </div>`
    };
  }
