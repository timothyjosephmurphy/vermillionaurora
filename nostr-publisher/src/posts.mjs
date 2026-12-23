// Nostr notes, published on the same Pacific-time schedule as TJ's Buffer posts (X / Instagram / Facebook).
// Never change or remove the id of an entry that has been published: its Durable Object receipt
// (nostr:sent:<id>) is what prevents a repeat. Syrenka and Honeybadger are published (Oct 3 and Oct 6).
// The El Zonte entry keeps its original id but moved from Oct 8, 11 PM to Sun Oct 11, 10 AM (El Zonte at Dawn),
// so at most one El Zonte note can ever go out.
// text: the Nostr note body (the X caption without its trailing tjm.art link and without X @handles);
// the publisher appends https://tjm.art + productUrl and the image URL. xText keeps the Buffer X caption for reference.
// A note whose text already contains its tjm.art + productUrl link (Moonrise, the testimonial request) is not given a second one.
export const posts = [
  {
    "id": "launch-warszawska-syrenka-2026-10-03",
    "title": "Warszawska Syrenka",
    "scheduledAt": "2026-10-03T23:00:00-07:00",
    "text": "I painted Warszawska Syrenka for the Bitcoin Film Festival in Warsaw. She is the city’s guardian, with hussar wings and a Bitcoin shield. I wanted the painting to carry Warsaw’s resilience, too: after World War II, its Old Town was rebuilt from ruins.\n\nMy new website is launching, with original paintings, fine-art prints, and commissions available to explore. Visit tjm.art.",
    "imageUrl": "https://tjm.art/gallery-images/warszawska-syrenka.jpeg",
    "productUrl": "/paintings/warszawska-syrenka/",
    "facebookText": "I painted Warszawska Syrenka for the Bitcoin Film Festival in Warsaw. She is the city’s guardian, with hussar wings and a Bitcoin shield. I wanted the painting to carry Warsaw’s resilience, too: after World War II, its Old Town was rebuilt from ruins.\n\nMy new website is launching, with original paintings, fine-art prints, and commissions available to explore. Visit tjm.art.\n\nExplore this painting: https://tjm.art/paintings/warszawska-syrenka/",
    "instagramText": "I painted Warszawska Syrenka for the Bitcoin Film Festival in Warsaw. She is the city’s guardian, with hussar wings and a Bitcoin shield. I wanted the painting to carry Warsaw’s resilience, too: after World War II, its Old Town was rebuilt from ruins.\n\nMy new website is launching, with original paintings, fine-art prints, and commissions available to explore. Visit tjm.art — link in bio.",
    "xText": "Warszawska Syrenka, painted for Bitcoin Film Festival Warsaw: the city’s guardian, hussar wings, and a Bitcoin shield. Originals, fine-art prints and commissions: https://tjm.art/paintings/warszawska-syrenka/"
  },
  {
    "id": "launch-honeybadger-cub-2026-10-06",
    "title": "Honeybadger and Cub with Genesis Block",
    "scheduledAt": "2026-10-06T07:00:00-07:00",
    "text": "In Honeybadger and Cub with Genesis Block, a fierce protector turns toward the future with tenderness. Behind them is Bitcoin’s Genesis block—the beginning of the chain. I built that pattern into the painting with clear-wax resist before adding watercolor.\n\nFor me, the painting brings together protection, care for future generations, and the freedom to build for the long term.\n\nMy new website is launching, with original paintings, fine-art prints, and commissions available to explore. Visit tjm.art.",
    "imageUrl": "https://tjm.art/gallery-images/honeybadger-and-cub.jpeg",
    "productUrl": "/paintings/honeybadger-and-cub-with-genesis-block/",
    "facebookText": "In Honeybadger and Cub with Genesis Block, a fierce protector turns toward the future with tenderness. Behind them is Bitcoin’s Genesis block—the beginning of the chain. I built that pattern into the painting with clear-wax resist before adding watercolor.\n\nFor me, the painting brings together protection, care for future generations, and the freedom to build for the long term.\n\nMy new website is launching, with original paintings, fine-art prints, and commissions available to explore. Visit tjm.art.\n\nExplore this painting: https://tjm.art/paintings/honeybadger-and-cub-with-genesis-block/",
    "instagramText": "In Honeybadger and Cub with Genesis Block, a fierce protector turns toward the future with tenderness. Behind them is Bitcoin’s Genesis block—the beginning of the chain. I built that pattern into the painting with clear-wax resist before adding watercolor.\n\nFor me, the painting brings together protection, care for future generations, and the freedom to build for the long term.\n\nMy new website is launching, with original paintings, fine-art prints, and commissions available to explore. Visit tjm.art — link in bio.",
    "xText": "Honeybadger and Cub with Genesis Block: fierce protection, care for future generations, and Bitcoin’s first block in clear wax resist and watercolor. Originals, prints, commissions: https://tjm.art/paintings/honeybadger-and-cub-with-genesis-block/"
  },
  {
    "id": "launch-sunrise-el-zonte-bitcoin-beach-2026-10-08",
    "title": "El Zonte at Dawn",
    "scheduledAt": "2026-10-11T10:00:00-07:00",
    "text": "Before dawn at the Punta El Zonte hostel, where the river meets the surf. Surfers paddling out, round stones tumbling in the waves, and that luminous tropical light. I painted it back in my Seattle studio. El Zonte at Dawn, original and prints:",
    "imageUrl": "https://tjm.art/gallery-images/el-zonte-at-dawn-2026.jpg",
    "productUrl": "/paintings/painting-shoreline-at-dusk/",
    "xText": "Before dawn at the Punta El Zonte hostel, where the river meets the surf. Surfers paddling out, round stones tumbling in the waves, and that luminous tropical light. I painted it back in my Seattle studio. El Zonte at Dawn, original and prints: https://tjm.art/paintings/painting-shoreline-at-dusk/"
  },
  {
    "id": "campaign-chase-toole-triptych-2026-10-13",
    "title": "El Salvador: Past, Present and Future (with Chase Toole)",
    "scheduledAt": "2026-10-13T07:00:00-07:00",
    "text": "El Salvador: Past, Present and Future. Three paintings I made in 2022 with Chase Toole, my art mentor for almost a decade and a concept artist in the video game industry. Watercolor pastel, 24 × 48 in each, $1,000 each:",
    "imageUrl": "https://tjm.art/gallery-images/insect-garden.jpg",
    "productUrl": "/exhibitions/chase-toole/",
    "xText": "El Salvador: Past, Present and Future. Three paintings I made in 2022 with Chase Toole, my art mentor for almost a decade and a concept artist in the video game industry. Watercolor pastel, 24 × 48 in each, $1,000 each: https://tjm.art/exhibitions/chase-toole/"
  },
  {
    "id": "campaign-cormorant-mural-2026-10-15",
    "title": "Cormorant Presiding over Sunset on Puget Sound",
    "scheduledAt": "2026-10-15T18:00:00-07:00",
    "text": "New mural in a Seattle garden: Cormorant Presiding over Sunset on Puget Sound. Brian and Marcos wanted their favorite view of the Olympics on their fence. Watercolor study first, then acrylic on board. Mural commissions open:",
    "imageUrl": "https://tjm.art/murals/images/cormorant-hero-hires.jpg",
    "productUrl": "/murals/",
    "xText": "New mural in a Seattle garden: Cormorant Presiding over Sunset on Puget Sound. Brian and Marcos wanted their favorite view of the Olympics on their fence. Watercolor study first, then acrylic on board. Mural commissions open: https://tjm.art/murals/"
  },
  {
    "id": "campaign-testimonial-request-2026-10-16",
    "title": "Share a testimonial",
    "scheduledAt": "2026-10-16T12:00:00-07:00",
    "text": "Have one of my paintings at home? I'd love to hear about it. Share a testimonial with photos, or a short selfie video of you in front of your painting talking about it. If I approve it, I'll thank you with a personal code for a print of mine at cost: https://tjm.art/testimonials/#share",
    "imageUrl": "https://tjm.art/product-media/el-zonte/room-1-1600.jpg",
    "productUrl": "/testimonials/",
    "xText": "Have one of my paintings at home? I'd love to hear about it. Share a testimonial with photos, or a short selfie video of you in front of your painting talking about it. If I approve it, I'll thank you with a personal code for a print of mine at cost: https://tjm.art/testimonials/#share"
  },
  {
    "id": "campaign-dorian-nakamoto-2026-10-17",
    "title": "Dorian Nakamoto",
    "scheduledAt": "2026-10-17T10:00:00-07:00",
    "text": "Dorian Nakamoto, in watercolor pastel. The press once called him Satoshi. Whoever Satoshi is, the work speaks for itself. Original 12 × 15 in, $200. Prints from $25:",
    "imageUrl": "https://tjm.art/gallery-images/portrait-in-gold.jpg",
    "productUrl": "/paintings/painting-portrait-in-gold/",
    "xText": "Dorian Nakamoto, in watercolor pastel. The press once called him Satoshi. Whoever Satoshi is, the work speaks for itself. Original 12 × 15 in, $200. Prints from $25: https://tjm.art/paintings/painting-portrait-in-gold/"
  },
  {
    "id": "campaign-friends-club-mural-2026-10-20",
    "title": "Friends Club mural, Lillooet BC",
    "scheduledAt": "2026-10-20T07:00:00-07:00",
    "text": "A 40 × 9 ft shipping container in Lillooet, BC. A day of pressure washing, a paint sprayer none of us had used, then spray cans and an airbrush I learned the week before. Festivalgoers added a few hundred dancer stickers. Trust the process.",
    "imageUrl": "https://tjm.art/murals/images/008f6e26.jpg",
    "productUrl": "/murals/",
    "xText": "A 40 × 9 ft shipping container in Lillooet, BC. A day of pressure washing, a paint sprayer none of us had used, then spray cans and an airbrush I learned the week before. Festivalgoers added a few hundred dancer stickers. Trust the process. https://tjm.art/murals/"
  },
  {
    "id": "campaign-coined-in-watercolor-poster-2026-10-22",
    "title": "Coined in Watercolor Film Poster",
    "scheduledAt": "2026-10-22T18:00:00-07:00",
    "text": "The poster for Coined in Watercolor, Gavin Robertson's documentary about my path into art. Pastel, a loose wash, then more color. The subtitle is clear wax: the paint slides off and the words appear. Watch the film: https://www.youtube.com/watch?v=i7tvzE_bqM8",
    "imageUrl": "https://tjm.art/display/002-1c53ed3427-360.webp",
    "productUrl": "/paintings/coined-in-watercolor-film-poster/",
    "xText": "The poster for Coined in Watercolor, Gavin Robertson's documentary about my path into art. Pastel, a loose wash, then more color. The subtitle is clear wax: the paint slides off and the words appear. Watch the film: https://www.youtube.com/watch?v=i7tvzE_bqM8"
  },
  {
    "id": "campaign-moonrise-north-cascades-2026-10-24",
    "title": "Moonrise Over the Cascades",
    "scheduledAt": "2026-10-24T10:00:00-07:00",
    "text": "Moonrise Over the Cascades. Dark firs, a mountain lake, and a road of moonlight across the water. Watercolor pastel, 12 × 23 in. The original is available, $500, and prints start at $35: https://tjm.art/paintings/painting-moonlit-water/",
    "imageUrl": "https://tjm.art/gallery-images/moonrise-over-the-cascades.jpg",
    "productUrl": "/paintings/painting-moonlit-water/",
    "xText": "Moonrise in the North Cascades. Dark firs, a mountain lake, and a road of moonlight across the water. Watercolor pastel, 16 × 24 in. The original is available, $600: https://tjm.art/paintings/painting-moonlit-water/"
  },
  {
    "id": "campaign-honeybadger-prints-2026-10-27",
    "title": "Honeybadger and Cub with Genesis Block",
    "scheduledAt": "2026-10-27T07:00:00-07:00",
    "text": "Fix the money, fix the world, and think about who inherits it. Honeybadger and Cub with Genesis Block comes as a fine-art print on textured watercolor paper, $25 / $35 / $50 by size. Original $1,200.",
    "imageUrl": "https://tjm.art/gallery-images/honeybadger-and-cub.jpeg",
    "productUrl": "/paintings/honeybadger-and-cub-with-genesis-block/",
    "xText": "Fix the money, fix the world, and think about who inherits it. Honeybadger and Cub with Genesis Block comes as a fine-art print on textured watercolor paper, $25 / $35 / $50 by size. Original $1,200. https://tjm.art/paintings/honeybadger-and-cub-with-genesis-block/"
  },
  {
    "id": "campaign-layers-of-sound-live-looping-2026-10-27",
    "title": "Layers of Sound: My Live Looping Guitar Setup",
    "scheduledAt": "2026-10-27T10:00:00-07:00",
    "text": "Most of my days go to watercolor. Lately I've been building layers the same way on guitar: live looping with a Ditto X4, an HX Stomp XL, and an EV-30.\n\nWrote up the setup, the sound, and a lesson with my teacher Chris Flanders.",
    "imageUrl": "https://img.tjm.art/blog/live-looping-guitar/live-looping-guitar-poster.jpg",
    "productUrl": "/blog/live-looping-guitar/",
    "xText": "Most of my days go to watercolor. Lately I've been building layers the same way on guitar: live looping with a Ditto X4, an HX Stomp XL, and an EV-30.\n\nWrote up the setup, the sound, and a lesson with my teacher Chris Flanders. https://tjm.art/blog/live-looping-guitar/"
  },
  {
    "id": "campaign-exhibition-history-2026-10-29",
    "title": "Where my paintings have hung",
    "scheduledAt": "2026-10-29T18:00:00-07:00",
    "text": "Where my paintings have hung: Seattle (Intiman auction, Studio 601, Victrola), Adopting Bitcoin in El Salvador and Cape Town, the Bitcoin Film Festival in Warsaw, plus murals in Lillooet and Berlín, El Salvador. Vengo a mirar el mundo de nuevo.",
    "imageUrl": "https://tjm.art/display/027-d77f112227-480.webp",
    "productUrl": "/exhibitions/world-map/",
    "xText": "Where my paintings have hung: Seattle (Intiman auction, Studio 601, Victrola), @AdoptingBTC in El Salvador and Cape Town, @bitcoinfilmfest in Warsaw, plus murals in Lillooet and Berlín, El Salvador. Vengo a mirar el mundo de nuevo. https://tjm.art/exhibitions/world-map/"
  },
  {
    "id": "campaign-maui-sunset-kihei-2026-10-31",
    "title": "Maui Sunset from Kihei",
    "scheduledAt": "2026-10-31T10:00:00-07:00",
    "text": "Maui Sunset from Kihei. Fire in the clouds and the sea catching it. Watercolor pastel, 24 × 48 in. Original $1,000, fine-art prints from $35.",
    "imageUrl": "https://tjm.art/gallery-images/red-horizon.jpg",
    "productUrl": "/paintings/painting-red-horizon/",
    "xText": "Maui Sunset from Kihei. Fire in the clouds and the sea catching it. Watercolor pastel, 24 × 48 in. Original $1,000, fine-art prints from $35. https://tjm.art/paintings/painting-red-horizon/"
  },
  {
    "id": "campaign-sunrise-rainier-eagle-2026-11-03",
    "title": "Sunrise on Rainier with Eagle",
    "scheduledAt": "2026-11-03T07:00:00-08:00",
    "text": "The view that made me a painter: Mount Rainier from a beach on Lake Washington, where I sit and breathe a few times a week. One morning an eagle caught a fish and the whole beach cheered. Sunrise on Rainier with Eagle, prints $30:",
    "imageUrl": "https://tjm.art/gallery-images/portrait-with-hat.jpg",
    "productUrl": "/paintings/painting-portrait-with-hat/",
    "xText": "The view that made me a painter: Mount Rainier from a beach on Lake Washington, where I sit and breathe a few times a week. One morning an eagle caught a fish and the whole beach cheered. Sunrise on Rainier with Eagle, prints $30: https://tjm.art/paintings/painting-portrait-with-hat/"
  },
  {
    "id": "campaign-syrenka-commissions-2026-11-05",
    "title": "Warszawska Syrenka: sketch to final (commissions)",
    "scheduledAt": "2026-11-05T18:00:00-08:00",
    "text": "Syrenka went sketch → color study → final, revised with the festival at each step. Commissions work the same way: portraits from $100, landscapes from $250, 50% deposit, usually 2–4 weeks. Want one before the holidays?",
    "imageUrl": "https://tjm.art/display/009-807265b533-360.webp",
    "productUrl": "/commissions/",
    "xText": "Syrenka went sketch → color study → final, revised with the festival at each step. Commissions work the same way: portraits from $100, landscapes from $250, 50% deposit, usually 2–4 weeks. Want one before the holidays? https://tjm.art/commissions/"
  },
  {
    "id": "campaign-berlin-el-salvador-sign-2026-11-07",
    "title": "Berlín, El Salvador community sign",
    "scheduledAt": "2026-11-07T10:00:00-08:00",
    "text": "In Berlín, El Salvador, I walked into the Bitcoin Community Center and asked how I could help before the festival. They needed a sign. Borrowed materials, bought paint, used their projector. It hangs at the court by the main square.",
    "imageUrl": "https://tjm.art/murals/images/berlin-el-salvador/artist-with-sign.jpeg",
    "productUrl": "/murals/berlin-el-salvador/",
    "xText": "In Berlín, El Salvador, I walked into the Bitcoin Community Center and asked how I could help before the festival. They needed a sign. Borrowed materials, bought paint, used their projector. It hangs at the court by the main square. @BitcoinBerlinSV https://tjm.art/murals/berlin-el-salvador/"
  },
  {
    "id": "campaign-walk-my-paintings-3d-gallery-2026-11-04",
    "title": "Walk My 206 Paintings in 3D",
    "scheduledAt": "2026-11-04T19:05:00-08:00",
    "text": "I set up a 3D gallery where you walk all 206 of my current paintings, hung at true size in lit rooms.\n\nCourtyards. Murals. Dad's side gallery. Buy Scanner, soup thermos, gravity gun, glitter cannon. Pillar of light to check out. Pay with Bitcoin.\n\nAlso https://tjm.art/play",
    "imageUrl": "https://img.tjm.art/social/gallery-3d-nov-4-2026/02-hex-wall.png",
    "productUrl": "/blog/walk-my-paintings-3d-gallery/",
    "xText": "I set up a 3D gallery where you walk all 206 of my current paintings, hung at true size in lit rooms.\n\nCourtyards. Murals. Dad's side gallery. Buy Scanner, soup thermos, gravity gun, glitter cannon. Pillar of light to check out. Pay with Bitcoin.\n\nhttps://tjm.art/blog/walk-my-paintings-3d-gallery/"
  },
  {
    "id": "campaign-halloween-doc-holliday-2026-11-11",
    "title": "I Shaved My Beard to Be Doc Holliday",
    "scheduledAt": "2026-11-11T19:15:00-08:00",
    "text": "Shaved my beard for Halloween and went as Doc Holliday.\n\nBest part of the night: a blackjack table where you bet treasures, not money. I put up a singing bowl and walked away with a copper water bottle. Also found out gyroscope toys feel like touching a higher dimensional object.\n\nHolsters by Zatcabala Oregon Leathercraft. Photos by Sergey Avdeev (sergeyavdeev.com).\n\nMy paintings and prints are on tjm.art. You can pay with Bitcoin.",
    "imageUrl": "https://tjm.art/blog/halloween-doc-holliday/media/doc-holliday-tin-cup-closeup.jpg",
    "productUrl": "/blog/halloween-doc-holliday/",
    "xText": "Shaved my beard for Halloween and went as Doc Holliday.\n\nBest part of the night: a blackjack table where you bet treasures, not money. I put up a singing bowl and walked away with a copper water bottle.\n\nHolsters by Zatcabala Oregon Leathercraft. Photos by Sergey Avdeev (sergeyavdeev.com). Pay with Bitcoin.\n\nhttps://tjm.art/blog/halloween-doc-holliday/"
  },
  // X-to-Nostr backfill (Dec 15, 2026): TJ's original X posts that were not yet on Nostr, oldest first,
  // keeping their original X time as scheduledAt (and so as the note's created_at). backfill: true lets them
  // publish even though their time is before the publisher was first activated. Media links point to the
  // original X media (pbs.twimg.com / video.twimg.com) or img.tjm.art.
  {
    "id": "backfill-x-2032563236600688726",
    "title": "X post 2032563236600688726",
    "scheduledAt": "2026-03-13T14:03:33-07:00",
    "backfill": true,
    "productUrl": "",
    "text": "https://video.twimg.com/ext_tw_video/2032563192426287104/pu/vid/avc1/1280x720/q0NgquH7NnjCr9Ha.mp4?tag=12",
    "imageUrl": "",
    "xId": "2032563236600688726"
  },
  {
    "id": "backfill-x-2033274091206218108",
    "title": "Gm blues",
    "scheduledAt": "2026-03-15T13:08:14-07:00",
    "backfill": true,
    "productUrl": "",
    "text": "Gm blues\n\nhttps://video.twimg.com/ext_tw_video/2033273912008806400/pu/vid/avc1/1280x720/fEqsMKWR9WT0KMW8.mp4?tag=12",
    "imageUrl": "",
    "xId": "2033274091206218108"
  },
  {
    "id": "backfill-x-2033277096391495844",
    "title": "Gm Blues with triads",
    "scheduledAt": "2026-03-15T13:20:10-07:00",
    "backfill": true,
    "productUrl": "",
    "text": "Gm Blues with triads\n\nhttps://video.twimg.com/ext_tw_video/2033276869181927424/pu/vid/avc1/1280x720/rNMaFxyI-4JJgLuj.mp4?tag=12",
    "imageUrl": "",
    "xId": "2033277096391495844"
  },
  {
    "id": "backfill-x-2034064151140831602",
    "title": "Happy St Patrick’s day, Molly Malone!",
    "scheduledAt": "2026-03-17T17:27:39-07:00",
    "backfill": true,
    "productUrl": "",
    "text": "Happy St Patrick’s day, Molly Malone!\n\nhttps://video.twimg.com/ext_tw_video/2034064079313375232/pu/vid/avc1/1280x720/cv-XPjJ8XWw3jocO.mp4?tag=12",
    "imageUrl": "",
    "xId": "2034064151140831602"
  },
  {
    "id": "backfill-x-2034724950884614224",
    "title": "Wild Rover",
    "scheduledAt": "2026-03-19T13:13:26-07:00",
    "backfill": true,
    "productUrl": "",
    "text": "Wild Rover\n\nhttps://video.twimg.com/amplify_video/2034724841316823040/vid/avc1/1920x1080/NZWG9M2EKXkekfvw.mp4",
    "imageUrl": "",
    "xId": "2034724950884614224"
  },
  {
    "id": "backfill-x-2034805429868667389",
    "title": "Improv after two days of drilling Irish tunes",
    "scheduledAt": "2026-03-19T18:33:13-07:00",
    "backfill": true,
    "productUrl": "",
    "text": "Improv after two days of drilling Irish tunes\n\nhttps://video.twimg.com/ext_tw_video/2034805269386207232/pu/vid/avc1/1280x720/ywNM7s_s3RW7qZAo.mp4?tag=12",
    "imageUrl": "",
    "xId": "2034805429868667389"
  },
  {
    "id": "backfill-x-2057597914176995781",
    "title": "Mural I painted in Lillooet BC",
    "scheduledAt": "2026-05-21T16:02:25-07:00",
    "backfill": true,
    "productUrl": "",
    "text": "Mural I painted in Lillooet BC\n\nhttps://pbs.twimg.com/media/HI4OZb0bwAASMPV.jpg",
    "imageUrl": "",
    "xId": "2057597914176995781"
  },
  {
    "id": "backfill-x-2057877718809850356",
    "title": "X post 2057877718809850356",
    "scheduledAt": "2026-05-22T10:34:16-07:00",
    "backfill": true,
    "productUrl": "",
    "text": "https://video.twimg.com/amplify_video/2057877679714779138/vid/avc1/1280x720/rvoBXLNJuEPTNM5y.mp4",
    "imageUrl": "",
    "xId": "2057877718809850356"
  },
  {
    "id": "backfill-x-2062958167412412677",
    "title": "#bitcoinfilmfest #bff26 Trezor Gavin and I in Warsaw at the ",
    "scheduledAt": "2026-06-05T11:02:09-07:00",
    "backfill": true,
    "productUrl": "",
    "text": "#bitcoinfilmfest #bff26 Trezor Gavin and I in Warsaw at the Kinoteka! Thank you Tomek!\n\nhttps://pbs.twimg.com/media/HKEZgw2XYAAap2K.jpg",
    "imageUrl": "",
    "xId": "2062958167412412677"
  },
  {
    "id": "backfill-x-2090836059538248070",
    "title": "4 measure loop with the lead centered around a quickly stumm",
    "scheduledAt": "2026-08-21T09:18:57-07:00",
    "backfill": true,
    "productUrl": "",
    "text": "4 measure loop with the lead centered around a quickly stummed barre chord at the twelfth fret, varying the theme each loop\n\nhttps://video.twimg.com/amplify_video/2090835971365625856/vid/avc1/1280x720/vQ3MAbrNyUCIww_n.mp4",
    "imageUrl": "",
    "xId": "2090836059538248070"
  },
  {
    "id": "backfill-x-2095245949350326748",
    "title": "G major late summer vibes",
    "scheduledAt": "2026-09-02T13:22:16-07:00",
    "backfill": true,
    "productUrl": "",
    "text": "G major late summer vibes\n\nhttps://video.twimg.com/amplify_video/2095245655757467648/vid/avc1/1280x720/4TMO06KwLMuewf7W.mp4",
    "imageUrl": "",
    "xId": "2095245949350326748"
  },
  {
    "id": "backfill-x-2100013056596349118",
    "title": "Psychedelic",
    "scheduledAt": "2026-09-15T17:05:03-07:00",
    "backfill": true,
    "productUrl": "",
    "text": "Psychedelic\n\nhttps://video.twimg.com/amplify_video/2100012872327966720/vid/avc1/1280x720/L55xlcsCCMd5snO6.mp4",
    "imageUrl": "",
    "xId": "2100013056596349118"
  },
  {
    "id": "backfill-x-2101401361456005399",
    "title": "Beginning to understand the circle of fifths and 7th chords",
    "scheduledAt": "2026-09-19T13:01:41-07:00",
    "backfill": true,
    "productUrl": "",
    "text": "Beginning to understand the circle of fifths and 7th chords\n\nhttps://video.twimg.com/amplify_video/2101401316266516480/vid/avc1/1280x720/IFpuA3OtRnFOGFLO.mp4",
    "imageUrl": "",
    "xId": "2101401361456005399"
  },
  {
    "id": "backfill-x-2111565267109032322",
    "title": "I turned my gallery into a Quake-style dungeon. 🎨🗡️",
    "scheduledAt": "2026-10-17T14:09:25-07:00",
    "backfill": true,
    "productUrl": "",
    "text": "I turned my gallery into a Quake-style dungeon. 🎨🗡️\n\nExplore 206 paintings in 3D, right in your browser. Walk toward the hologram of me playing guitar in each room and the music gets louder. Flip through my art books page by page, splat the walls with a paint gun, and find the slipgate to the hyperspace realm full of machine elves.\n\nSee one you love up close? Prints and originals are available right from the walls.\n\nHuge thanks to bot for building it with me, and to romanugarte_ and the team for making it possible. 🙏\n\nWhat's the first thing you'd go looking for? 👇\nhttps://tjm.art/play/?v=3",
    "imageUrl": "",
    "xId": "2111565267109032322"
  },
  {
    "id": "backfill-x-2111632949284122950",
    "title": "This week in the studio: six Strawberry Point paintings ente",
    "scheduledAt": "2026-10-17T18:38:22-07:00",
    "backfill": true,
    "productUrl": "",
    "text": "This week in the studio: six Strawberry Point paintings entered in two juried shows, I turned my gallery into a playable 3D dungeon, and the Olympic coast series keeps growing. 🎨\n\nThe full recap, with pictures: https://tjm.art/blog/my-week-in-art-oct-11-17-2026/\n\nWhich one would you hang on your wall? 👇",
    "imageUrl": "",
    "xId": "2111632949284122950"
  },
  {
    "id": "backfill-x-2112308210803888306",
    "title": "I’ve found the dubstep wobble",
    "scheduledAt": "2026-10-19T15:21:36-07:00",
    "backfill": true,
    "productUrl": "",
    "text": "I’ve found the dubstep wobble\n\nhttps://video.twimg.com/amplify_video/2112306863492808704/vid/avc1/1920x1080/gFaOXf-hvPKEHld2.mp4",
    "imageUrl": "",
    "xId": "2112308210803888306"
  },
  {
    "id": "backfill-x-2112590445922377865",
    "title": "I painted Hope, the Vermillion Aurora thinking about Bitcoin",
    "scheduledAt": "2026-10-20T10:03:06-07:00",
    "backfill": true,
    "productUrl": "",
    "text": "I painted Hope, the Vermillion Aurora thinking about Bitcoin as a sunrise. A bright orange dawn after a long night of money that kept losing its value. Watercolor pastel, 44 × 22 in. The original and prints are on https://tjm.art. https://tjm.art/products/hope-the-vermillion-aurora/\n\nhttps://pbs.twimg.com/media/HVFt0J9WcAA4tM6.jpg",
    "imageUrl": "",
    "xId": "2112590445922377865"
  },
  {
    "id": "backfill-x-2112953169068044726",
    "title": "Meditation at Denny Blaine. Lake Washington, early, before a",
    "scheduledAt": "2026-10-21T10:04:26-07:00",
    "backfill": true,
    "productUrl": "",
    "text": "Meditation at Denny Blaine. Lake Washington, early, before anyone else shows up. Watercolor, 16 × 23 in, 2022. The original and prints are on https://tjm.art. https://tjm.art/products/meditation-at-denny-blaine/\n\nhttps://pbs.twimg.com/media/HVK3tZvXwAARHtN.jpg",
    "imageUrl": "",
    "xId": "2112953169068044726"
  },
  {
    "id": "backfill-x-2113307350786310589",
    "title": "Working on a sound: looped trance and dubstep on live instru",
    "scheduledAt": "2026-10-22T09:31:50-07:00",
    "backfill": true,
    "productUrl": "",
    "text": "Working on a sound: looped trance and dubstep on live instruments. New Line 6 HX Stomp XL, a looper, and the bass my dad bought the Christmas I got a guitar. He never played it. https://tjm.art/blog/finding-a-sound-bass-from-dad/\n\nhttps://video.twimg.com/ext_tw_video/2113307273208479744/pu/vid/avc1/1280x720/bRcKHyM7cpAE0oSn.mp4?tag=12",
    "imageUrl": "",
    "xId": "2113307350786310589"
  },
  {
    "id": "backfill-x-2113677718952759602",
    "title": "Chase Toole, my art mentor since 2017. We were neighbors in ",
    "scheduledAt": "2026-10-23T10:03:33-07:00",
    "backfill": true,
    "productUrl": "",
    "text": "Chase Toole, my art mentor since 2017. We were neighbors in Seattle. He's a concept artist in video games, lives in Montreal now, and we still meet to talk about my work. Watercolor pastel, 12 × 15 in, 2025. The original and prints are on http://tjm.art: https://tjm.art/products/painting-portrait-in-green/\n\nhttps://pbs.twimg.com/media/HVVKrzpWUAA-Xsa.jpg",
    "imageUrl": "",
    "xId": "2113677718952759602"
  },
  {
    "id": "backfill-x-2114402302425444621",
    "title": "Jimmy Song in a white hat. Watercolor pastel on",
    "scheduledAt": "2026-10-25T10:02:47-07:00",
    "backfill": true,
    "productUrl": "",
    "text": "Jimmy Song in a white hat. Watercolor pastel on Arches cold press, 15 × 24 in, 2024. He's on page 52 of my book Watercolor Portraits, in the section of 30 Bitcoiner portraits. The original is on https://tjm.art: https://tjm.art/products/painting-chef-in-white/\n\nhttps://pbs.twimg.com/media/HVfdsJaXgAM9kT3.jpg",
    "imageUrl": "",
    "xId": "2114402302425444621"
  },
  {
    "id": "backfill-x-2114765134790808040",
    "title": "Pages 50 to 76 of my book Watercolor Portraits are 30 Bitcoi",
    "scheduledAt": "2026-10-26T10:04:33-07:00",
    "backfill": true,
    "productUrl": "",
    "text": "Pages 50 to 76 of my book Watercolor Portraits are 30 Bitcoiner portraits: Michael Saylor, Nick Szabo, Tomer Strolight, Maya Parbhoe, Dorian Nakamoto, Jimmy Song, four of Brekkie, and more. All in watercolor pastel. The book is on https://tjm.art: https://tjm.art/products/watercolor-portraits/\n\nhttps://pbs.twimg.com/media/HVknrwgWEAANdHX.jpg",
    "imageUrl": "",
    "xId": "2114765134790808040"
  },
  {
    "id": "backfill-x-2115490161572135136",
    "title": "El Salvador, 8 × 16 in, 2023. A small one: evening clouds li",
    "scheduledAt": "2026-10-28T10:05:33-07:00",
    "backfill": true,
    "productUrl": "",
    "text": "El Salvador, 8 × 16 in, 2023. A small one: evening clouds lit up over the water, with the light coming through in bands. Watercolor pastel on Arches cold press, page 44 of my book Watercolor Landscapes. The original is on https://tjm.art: https://tjm.art/products/painting-clouds-over-water/\n\nhttps://pbs.twimg.com/media/HVu7F4NWkAACjyQ.jpg",
    "imageUrl": "",
    "xId": "2115490161572135136"
  },
  {
    "id": "backfill-x-2115852265227485645",
    "title": "Flamenco Guitarist in Zihuatanejo. Just as we were getting r",
    "scheduledAt": "2026-10-29T10:04:25-07:00",
    "backfill": true,
    "productUrl": "",
    "text": "Flamenco Guitarist in Zihuatanejo. Just as we were getting ready for bed, we heard incredible music upstairs. We walked up and got a fantastic one-man flamenco concert on the balcony late at night. The sky behind him is the sunrise. https://tjm.art/products/archived-painting-66/\n\nhttps://pbs.twimg.com/media/HV0EbCJXwAAeS2O.jpg",
    "imageUrl": "",
    "xId": "2115852265227485645"
  },
  {
    "id": "backfill-x-2116214884044013740",
    "title": "Brekkie in his studio, with a block of orange calcite on a c",
    "scheduledAt": "2026-10-30T10:05:20-07:00",
    "backfill": true,
    "productUrl": "",
    "text": "Brekkie in his studio, with a block of orange calcite on a chain hoist, partway to becoming a Bitcoin B. Watercolor pastel on Arches cold press, 2025. Page 63 of my book Watercolor Portraits. The original is on https://tjm.art: https://tjm.art/products/painting-studio-figure/\n\nhttps://pbs.twimg.com/media/HV5OORnWEAAfUUX.jpg",
    "imageUrl": "",
    "xId": "2116214884044013740"
  },
  {
    "id": "backfill-x-2116275000781189171",
    "title": "I got a special Antonio Batzu statue with a paintbrush at BT",
    "scheduledAt": "2026-10-30T14:04:13-07:00",
    "backfill": true,
    "productUrl": "",
    "text": "I got a special Antonio Batzu statue with a paintbrush at BTC Prague\n\nhttps://pbs.twimg.com/media/HV6E5MUaIAAOBSn.jpg",
    "imageUrl": "",
    "xId": "2116275000781189171"
  },
  {
    "id": "backfill-x-2116576783982043149",
    "title": "Sunset from Atami, El Salvador No. 1. My first time in El Sa",
    "scheduledAt": "2026-10-31T10:03:24-07:00",
    "backfill": true,
    "productUrl": "",
    "text": "Sunset from Atami, El Salvador No. 1. My first time in El Salvador, 2022. Cabanas on the beach, a surf lesson, a really good restaurant up on a cliff. I painted three Atami sunsets. They hang together in the dungeon gallery at https://tjm.art/play. https://tjm.art/products/archived-painting-246/\n\nhttps://pbs.twimg.com/media/HV-XXnhWgAAG26G.jpg",
    "imageUrl": "",
    "xId": "2116576783982043149"
  },
  {
    "id": "backfill-x-2117074217074102640",
    "title": "That's me in skandasana on Playa de los Muertos in Puerto Va",
    "scheduledAt": "2026-11-01T18:00:01-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "That's me in skandasana on Playa de los Muertos in Puerto Vallarta at dawn. https://tjm.art/products/book-art-471daf14a8bb7883f114/\n\nhttps://pbs.twimg.com/media/HWFbx_QW0AAIxpR.jpg",
    "imageUrl": "",
    "xId": "2117074217074102640"
  },
  {
    "id": "backfill-x-2117317212881010715",
    "title": "Brekkie with the finished Bitcoin B in polished orange calci",
    "scheduledAt": "2026-11-02T10:05:36-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Brekkie with the finished Bitcoin B in polished orange calcite. On Friday I posted him hoisting it mid-carve. Watercolor pastel on Arches cold press, 2025, page 63 of my book Watercolor Portraits. The original is on https://tjm.art: https://tjm.art/products/painting-portrait-with-cheese/\n\nhttps://pbs.twimg.com/media/HWI4yPvXIAE6Hbl.jpg",
    "imageUrl": "",
    "xId": "2117317212881010715"
  },
  {
    "id": "backfill-x-2117679478503616782",
    "title": "Sedona: Bell Rock 2. From a trip with my dad. I heard the vo",
    "scheduledAt": "2026-11-03T10:05:06-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Sedona: Bell Rock 2. From a trip with my dad. I heard the vortexes might energize you or draw energy out of you. I had the second experience; my dad was very energized. Bell Rock was our first hike, and I painted it from a few different angles. https://tjm.art/products/book-art-27fee33e69f262ecfacb/\n\nhttps://pbs.twimg.com/media/HWOCQ2wXcAEdN5B.jpg",
    "imageUrl": "",
    "xId": "2117679478503616782"
  },
  {
    "id": "backfill-x-2118041860417475058",
    "title": "Lisa on the Floor. Lisa had a project painting the analemma'",
    "scheduledAt": "2026-11-04T10:05:05-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Lisa on the Floor. Lisa had a project painting the analemma's progression over the year from Seattle's latitude, and I helped her set up a projector. We had a fun time painting together. I took the photo while she was on the floor laughing. https://tjm.art/products/book-art-9c77e540218eab97ba3d/\n\nhttps://pbs.twimg.com/media/HWTL2Q0W0AA5zHK.jpg",
    "imageUrl": "",
    "xId": "2118041860417475058"
  },
  {
    "id": "backfill-x-2118404503426744764",
    "title": "Sunrise at Bass Coast. We'd danced all night with the ProVib",
    "scheduledAt": "2026-11-05T10:06:06-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Sunrise at Bass Coast. We'd danced all night with the ProVibers and were at the downtempo tent as the sun came up. I had a couple of packs of bacon. I made it in batches, and people ate it as it came out and told stories about the night. https://tjm.art/products/archived-painting-433/\n\nhttps://pbs.twimg.com/media/HWYVq3VXEAAqKGa.jpg",
    "imageUrl": "",
    "xId": "2118404503426744764"
  },
  {
    "id": "backfill-x-2118766885680394340",
    "title": "Vision of Ukraine at Peace. A mother and daughter over golde",
    "scheduledAt": "2026-11-06T10:06:04-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Vision of Ukraine at Peace. A mother and daughter over golden fields under a blue sky, like the flag. Nothing to fear on the horizon. But they're alone. There's no man in the picture. I painted it for an auction and sent the proceeds to a Ukrainian family. https://tjm.art/products/painting-sunflower-woman/\n\nhttps://pbs.twimg.com/media/HWdfQTKWEAA5Skt.jpg",
    "imageUrl": "",
    "xId": "2118766885680394340"
  },
  {
    "id": "backfill-x-2120794208516571598",
    "title": "Russell Leone came over and we played a couple of his origin",
    "scheduledAt": "2026-11-12T00:21:56-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Russell Leone came over and we played a couple of his original songs in my living room. This is \"Gasoline.\" I met him at Denny Blaine this summer. He's from Buffalo, getting into the Seattle scene.\nhttps://tjm.art/blog/jamming-with-russell-leone/\n\nhttps://video.twimg.com/ext_tw_video/2120794181429850112/pu/vid/avc1/1280x720/25Kk40xNpdUQUlnT.mp4?tag=12",
    "imageUrl": "",
    "xId": "2120794208516571598"
  },
  {
    "id": "backfill-x-2123572443922977098",
    "title": "Last Friday my watercolor Strawberry Point Backpacking Trip ",
    "scheduledAt": "2026-11-19T16:21:39-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Last Friday my watercolor Strawberry Point Backpacking Trip #2 won third place overall at the Woodinville Arts Alliance Sip &amp; Stroll, a juried show at The Winemakers Reserve. I'm still a little surprised.\n\nhttps://woodinvilleartsalliance.com/sip-stroll/\nhttps://www.instagram.com/woodinvilleartsalliance/\nhttps://www.instagram.com/thewinemakersreserve/\n\nhttps://pbs.twimg.com/media/HXhx4kBWYAAZVdS.jpg",
    "imageUrl": "",
    "xId": "2123572443922977098"
  },
  {
    "id": "backfill-x-2127970448193503502",
    "title": "I thank Satoshi Nakamoto for enabling me to afford a Nakamot",
    "scheduledAt": "2026-12-01T19:37:45-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "I thank Satoshi Nakamoto for enabling me to afford a Nakamoto cycle. The plate on my Triumph Street Twin is NAKA, for Nakamoto.\n\nhttps://pbs.twimg.com/media/HYgRQi3bQAEtaT6.jpg\n\nhttps://pbs.twimg.com/media/HYgRQi1bMAAmSju.jpg\n\nhttps://pbs.twimg.com/media/HYgRQi6aAAAxez6.jpg",
    "imageUrl": "",
    "xId": "2127970448193503502"
  },
  {
    "id": "backfill-x-2128933810712596501",
    "title": "Sunset at Kihei on Maui. In 2022 a friend and I sat in a qui",
    "scheduledAt": "2026-12-04T11:25:48-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Sunset at Kihei on Maui. In 2022 a friend and I sat in a quiet cove while a couple held their wedding. A kid on the rocks played an airplane dogfight. A guy came out of the bushes and said he was Fred Flintstone. He'd been sleeping there. ₿ preferred. https://tjm.art/products/painting-red-horizon/\n\nhttps://pbs.twimg.com/media/HYt-BQEWwAAd40x.jpg",
    "imageUrl": "",
    "xId": "2128933810712596501"
  },
  {
    "id": "backfill-x-2129021615643980032",
    "title": "Sunset from Sucia Island. My first time in an ocean-going ka",
    "scheduledAt": "2026-12-04T17:14:43-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Sunset from Sucia Island. My first time in an ocean-going kayak, 2023. Coming into Sucia, a strong current pulled us away from our landing, and for a bit it seemed like we might end up on the other island. Beautiful trip. ₿ preferred. https://tjm.art/products/painting-sunset-silhouette/\n\nhttps://pbs.twimg.com/media/HYvN4FsWoAAjqHG.jpg",
    "imageUrl": "",
    "xId": "2129021615643980032"
  },
  {
    "id": "backfill-x-2129280512438981101",
    "title": "Tahoma Meditation. That's me in my meditation blanket. Lisa ",
    "scheduledAt": "2026-12-05T10:23:28-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Tahoma Meditation. That's me in my meditation blanket. Lisa was in Tanzania while I watched a Maasai documentary and loved their plaid. She came back on my birthday with a blanket in it. \"Is this Maasai cloth?\" \"Yeah, it is!\" ₿ preferred. https://tjm.art/products/sunrise-on-tahoma-from-denny-blaine/\n\nhttps://pbs.twimg.com/media/HYy5V61X0AAizD2.jpg",
    "imageUrl": "",
    "xId": "2129280512438981101"
  },
  {
    "id": "backfill-x-2129385072998465922",
    "title": "Sunset in Greece, from a photo my sister Chelsea took on a c",
    "scheduledAt": "2026-12-05T17:18:58-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Sunset in Greece, from a photo my sister Chelsea took on a cruise. Over Thanksgiving I showed her and my dad the watercolor technique with a projector, and we each painted a version. This one is mine. ₿ preferred. https://tjm.art/products/book-art-e589c9375e23d1de4748/\n\nhttps://pbs.twimg.com/media/HY0YcJJWoAA6EVz.jpg",
    "imageUrl": "",
    "xId": "2129385072998465922"
  },
  {
    "id": "backfill-x-2129403460978200611",
    "title": "Sunshine, a song by Russell Leone, with me on bass. I made i",
    "scheduledAt": "2026-12-05T18:32:02-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Sunshine, a song by Russell Leone, with me on bass. I made it into a music video in my watercolor and pastel palette: Runway restyles, painted stills, and cymatics from the real audio pulsing behind us. How it was made: https://tjm.art/blog/sunshine-music-video/",
    "imageUrl": "",
    "xId": "2129403460978200611"
  },
  {
    "id": "backfill-x-2129643043930189854",
    "title": "Burning Man Temple 2022: Flame. From photos of the Temple in",
    "scheduledAt": "2026-12-06T10:24:03-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Burning Man Temple 2022: Flame. From photos of the Temple in four kinds of light: blue to pink at night, sun by day, and at the end, lit by itself on fire. People bring mementos and things to let go of, and it all burns. https://tjm.art/products/burning-man-temple-2022-flame/\n\nhttps://pbs.twimg.com/media/HY4DD_qX0AANfV-.jpg",
    "imageUrl": "",
    "xId": "2129643043930189854"
  },
  {
    "id": "backfill-x-2129746565061357730",
    "title": "Dad Meditating in Yellowstone. This spring my dad and I drov",
    "scheduledAt": "2026-12-06T17:15:24-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Dad Meditating in Yellowstone. This spring my dad and I drove from Minneapolis to Seattle and hiked Yellowstone. By the river he said he could feel the energy of the place and how connected he felt to the land. ₿ preferred. https://tjm.art/products/archived-painting-img-1555/\n\nhttps://pbs.twimg.com/media/HY5hNwtXoAAeAgz.jpg",
    "imageUrl": "",
    "xId": "2129746565061357730"
  },
  {
    "id": "backfill-x-2130005061736517952",
    "title": "Sunrise on Rainier from Denny Blaine. My blanket is on the r",
    "scheduledAt": "2026-12-07T10:22:34-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Sunrise on Rainier from Denny Blaine. My blanket is on the rocks and I've disappeared. It's still a self-portrait, and I'm everything in it. Lisa was climbing the mountain that day. She's in there, an inch below the top. ₿ preferred. https://tjm.art/products/sunrise-on-rainier-from-denny-blaine/\n\nhttps://pbs.twimg.com/media/HY9MUPzXMAAwxbU.jpg",
    "imageUrl": "",
    "xId": "2130005061736517952"
  },
  {
    "id": "backfill-x-2130111408087912570",
    "title": "Close to the Edge, from the inside cover of the Yes album. M",
    "scheduledAt": "2026-12-07T17:25:09-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Close to the Edge, from the inside cover of the Yes album. My mom painted it on her bedroom wall. We later lived in that house and I painted it on that same wall. Recently I painted it for her in watercolor. ₿ preferred. https://tjm.art/products/book-art-94e2edf9a24c90950489/\n\nhttps://pbs.twimg.com/media/HY-tCaAXYAARXY_.jpg",
    "imageUrl": "",
    "xId": "2130111408087912570"
  },
  {
    "id": "backfill-x-2130368192899911692",
    "title": "Sunrise in Puerto Vallarta, from the rooftop of my neighbors",
    "scheduledAt": "2026-12-08T10:25:32-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Sunrise in Puerto Vallarta, from the rooftop of my neighbors' place in the Zona Romántica. You can sometimes see whales in the bay, and a pirate ship runs a pirate theater show out there every day. ₿ preferred. https://tjm.art/products/book-art-87cf2a732259b313f5ab/\n\nhttps://pbs.twimg.com/media/HZCWlQvWEAEm4Nr.jpg",
    "imageUrl": "",
    "xId": "2130368192899911692"
  },
  {
    "id": "backfill-x-2130464747086557333",
    "title": "Guitar Sketch. A 46-second clip of me playing guitar, painte",
    "scheduledAt": "2026-12-08T16:49:12-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Guitar Sketch. A 46-second clip of me playing guitar, painted in watercolor with psychedelic layers, plus scenes animated with Runway, including my Cormorant painting taking off. ₿ preferred. https://tjm.art/blog/guitar-sketch-music-video/\n\nhttps://video.twimg.com/ext_tw_video/2130464710537478145/pu/vid/avc1/1280x720/dxm3qQhJ1ASf4Xep.mp4?tag=12",
    "imageUrl": "",
    "xId": "2130464747086557333"
  },
  {
    "id": "backfill-x-2130473589971333468",
    "title": "Lake in the North Cascades, from a hiking photo my friend Li",
    "scheduledAt": "2026-12-08T17:24:20-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Lake in the North Cascades, from a hiking photo my friend Lisa took. I usually paint bright primary color contrasts, so I wanted to try something monochrome. People comment on this one a lot, so I should probably do more like it. ₿ preferred. https://tjm.art/products/lake-in-the-north-cascades/\n\nhttps://pbs.twimg.com/media/HZD2cLkWsAASPQf.jpg",
    "imageUrl": "",
    "xId": "2130473589971333468"
  },
  {
    "id": "backfill-x-2130729871412269133",
    "title": "Moonrise Over the Cascades. My friend Lisa sent me a photo f",
    "scheduledAt": "2026-12-09T10:22:43-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Moonrise Over the Cascades. My friend Lisa sent me a photo from a North Cascades hike where she camped. I left the paper white for the moonlight. ₿ preferred. https://tjm.art/products/painting-moonlit-water/\n\nhttps://pbs.twimg.com/media/HZHfhtiWAAAzxv-.jpg",
    "imageUrl": "",
    "xId": "2130729871412269133"
  },
  {
    "id": "backfill-x-2130835558008025190",
    "title": "Sunrise on Rainier with Eagle. This view made me learn water",
    "scheduledAt": "2026-12-09T17:22:40-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Sunrise on Rainier with Eagle. This view made me learn watercolor: I wanted to capture the luminosity of the sky. One day an eagle swooped down for a fish, everyone on the beach cheered when it caught it, and the eagle turned and cried. ₿ preferred. https://tjm.art/products/painting-portrait-with-hat/\n\nhttps://pbs.twimg.com/media/HZI_pfxXsAAHQ1g.jpg",
    "imageUrl": "",
    "xId": "2130835558008025190"
  },
  {
    "id": "backfill-x-2130950121206485437",
    "title": "Thanks to Johnny Sunrise for the shout-out and for hosting s",
    "scheduledAt": "2026-12-10T00:57:54-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Thanks to Johnny Sunrise for the shout-out and for hosting such a great open mic at LZ's Tavern. Good night of local music. Thanks to everyone who played and everyone who came out to listen.\n\nhttps://pbs.twimg.com/media/HZKn17XWMAABx78.jpg",
    "imageUrl": "",
    "xId": "2130950121206485437"
  },
  {
    "id": "backfill-x-2131091317946003585",
    "title": "Sunrise on Tahoma with motorcycles. I painted it at Denny Bl",
    "scheduledAt": "2026-12-10T10:18:58-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Sunrise on Tahoma with motorcycles. I painted it at Denny Blaine, where I met a guy riding his motorcycle from Maine to Alaska. We hung out there for a couple of days. ₿ preferred. https://tjm.art/products/book-art-deb3358c321671dae1fc/\n\nhttps://pbs.twimg.com/media/HZMoQrkXMAEMlKK.jpg",
    "imageUrl": "",
    "xId": "2131091317946003585"
  },
  {
    "id": "backfill-x-2131196627780042904",
    "title": "Waterfall in Olympic Peninsula. I painted it from a hike wit",
    "scheduledAt": "2026-12-10T17:17:26-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Waterfall in Olympic Peninsula. I painted it from a hike with friends on a COVID cabin trip, on very rough Japanese rag paper, with a couple of logs hanging across the whitewater river. https://tjm.art/products/book-art-502372c530af5261540c/\n\nhttps://pbs.twimg.com/media/HZOICf9WEAAm22-.jpg",
    "imageUrl": "",
    "xId": "2131196627780042904"
  },
  {
    "id": "backfill-x-2131453514832347373",
    "title": "Girl Tuning Guitar. My friend's daughter, about five, at a s",
    "scheduledAt": "2026-12-11T10:18:13-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Girl Tuning Guitar. My friend's daughter, about five, at a ski chalet, tuning her tiny guitar. Her dad plays songs whenever people get together. I'm curious how well-tuned it ended up. https://tjm.art/paintings/painting-guitarist/\n₿ preferred\n\nhttps://pbs.twimg.com/media/HZRxrTXXwAA7Vcc.jpg",
    "imageUrl": "",
    "xId": "2131453514832347373"
  },
  {
    "id": "backfill-x-2131559537756795170",
    "title": "Pagoda in Botanical Garden. Down in Madison Valley is a wond",
    "scheduledAt": "2026-12-11T17:19:30-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Pagoda in Botanical Garden. Down in Madison Valley is a wonderful botanical garden with long trails I like to walk. The pagoda sits up high on a hill with a lake in front of it. An early painting, from around 2020. ₿ preferred. https://tjm.art/paintings/pagoda-in-botanical-garden/\n\nhttps://pbs.twimg.com/media/HZTSGqUXIAENIX6.jpg",
    "imageUrl": "",
    "xId": "2131559537756795170"
  },
  {
    "id": "backfill-x-2131817006512902379",
    "title": "Rescued Hummingbird. A friend's roommate found it lying on a",
    "scheduledAt": "2026-12-12T10:22:36-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Rescued Hummingbird. A friend's roommate found it lying on a forest trail and brought it home. She nursed it back to health. It became her friend, sat on her shoulder, and stayed a while before flying away. https://tjm.art/paintings/hummingbird-friend/\n\nhttps://pbs.twimg.com/media/HZW8RUQWwAAdAuS.jpg",
    "imageUrl": "",
    "xId": "2131817006512902379"
  },
  {
    "id": "backfill-x-2131904260744884319",
    "title": "Playing with Russell Leone at the first open mic at LZ's Tav",
    "scheduledAt": "2026-12-12T16:09:19-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Playing with Russell Leone at the first open mic at LZ's Tavern, hosted by Johnny Sunrise. Video by Johnny Sunrise. Next open mic is Thursday, December 17 at Great Notion in Ballard.\n\nhttps://video.twimg.com/ext_tw_video/2131904232743645185/pu/vid/avc1/720x1280/almxJeahuR1omal2.mp4?tag=12",
    "imageUrl": "",
    "xId": "2131904260744884319"
  },
  {
    "id": "backfill-x-2131922618093568394",
    "title": "Mt. Shuksan from the Mt. Baker Trail. I painted this on a hi",
    "scheduledAt": "2026-12-12T17:22:16-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Mt. Shuksan from the Mt. Baker Trail. I painted this on a hike with a friend while we were camping up there. From the trail we went on to Goat Lake.\n\nhttps://tjm.art/paintings/mt-shuksan-from-the-mt-baker-trail/\n\nhttps://pbs.twimg.com/media/HZYcUt4WQAAi8dG.jpg",
    "imageUrl": "",
    "xId": "2131922618093568394"
  },
  {
    "id": "backfill-x-2132177603972788706",
    "title": "Sunrise on Puget Sound. A friend sent me an aerial shot she ",
    "scheduledAt": "2026-12-13T10:15:29-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Sunrise on Puget Sound. A friend sent me an aerial shot she took from a helicopter over the Sound near dawn, and I painted it. https://tjm.art/paintings/sunrise-on-puget-sound/\n\nhttps://pbs.twimg.com/media/HZcEO1EXgAA0eyy.jpg",
    "imageUrl": "",
    "xId": "2132177603972788706"
  },
  {
    "id": "backfill-x-2132285158543757730",
    "title": "Sunrise on Playa. A self-portrait of me on the playa on day ",
    "scheduledAt": "2026-12-13T17:22:52-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Sunrise on Playa. A self-portrait of me on the playa on day four, wearing the white garb after sunrise. The tiredness is starting to set in. https://tjm.art/paintings/sunrise-on-playa/\n\nhttps://pbs.twimg.com/media/HZdmDWJWAAA4-hm.jpg",
    "imageUrl": "",
    "xId": "2132285158543757730"
  },
  {
    "id": "backfill-x-2132540740651614255",
    "title": "Cross on Maui. I painted this on a hike along the coast sout",
    "scheduledAt": "2026-12-14T10:18:27-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Cross on Maui. I painted this on a hike along the coast south of Kihei. Original and prints: https://tjm.art/paintings/cross-on-maui/ ₿ preferred\n\nhttps://pbs.twimg.com/media/HZhOgHoWMAApENv.jpg",
    "imageUrl": "",
    "xId": "2132540740651614255"
  },
  {
    "id": "backfill-x-2132646667815961058",
    "title": "Dawn on Mt. Vesper from Denny Blaine. A very early painting,",
    "scheduledAt": "2026-12-14T17:19:22-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Dawn on Mt. Vesper from Denny Blaine. A very early painting, one of the first I did large. It's the view looking east from Denny Blaine.\n\nhttps://tjm.art/paintings/dawn-on-mt-vesper-from-denny-blaine/\n\nhttps://pbs.twimg.com/media/HZiu18-WwAAgcwU.jpg",
    "imageUrl": "",
    "xId": "2132646667815961058"
  },
  {
    "id": "backfill-x-2132902359814595071",
    "title": "Joaquim in Zihuatanejo. I met Joaquim on a group trip down t",
    "scheduledAt": "2026-12-15T10:15:24-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Joaquim in Zihuatanejo. I met Joaquim on a group trip down there, and he bought this portrait at my Studio 601 show. It was the first painting I ever sold. https://tjm.art/paintings/joaquim-in-zihuatanejo/\n\nhttps://pbs.twimg.com/media/HZmXZLsXAAADovL.jpg",
    "imageUrl": "",
    "xId": "2132902359814595071"
  },
  {
    "id": "backfill-guitar-sketch-ii-2026-12-15",
    "title": "Guitar Sketch II",
    "scheduledAt": "2026-12-15T14:16:00-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Guitar Sketch II. That's me on guitar, with my paintings coming alive between the shots: a flamenco guitarist, Bell Rock in Sedona, a Mayan Warrior, and a sunset over the Twelve Apostles. Watercolor, a little psychedelia, and the music. More of my paintings at tjm.art/paintings/\n\nhttps://img.tjm.art/video/guitar-sketch-ii/guitar-sketch-ii-1080p.mp4",
    "imageUrl": ""
  },
  {
    "id": "backfill-guitar-sketch-iii-2026-12-16",
    "title": "Guitar Sketch III",
    "scheduledAt": "2026-12-16T19:20:00-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Guitar Sketch III. A short improvisation, and my painting Sunrise in El Zonte coming to life on the wall behind me.\n\nhttps://tjm.art/paintings/sunrise-in-el-zonte-large/\n\n₿ preferred\n\nhttps://img.tjm.art/video/guitar-sketch-iii/guitar-sketch-iii-v3-1080p.mp4",
    "imageUrl": ""
  },
  {
    "id": "backfill-travel-guitar-sketch-2026-12-21",
    "title": "Travel Guitar Sketch",
    "scheduledAt": "2026-12-21T18:05:00-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Travel Guitar Sketch. A short painting sketch on my road rig, my tiny Washburn Backpacker travel guitar, with my painting Hope, the Vermillion Aurora coming alive on the wall behind me.\n\nhttps://tjm.art/blog/travel-guitar-sketch/\n\n₿ preferred\n\nhttps://img.tjm.art/video/travel-guitar-sketch/travel-guitar-sketch-16x9.mp4",
    "imageUrl": ""
  },
  {
    "id": "backfill-patterns-that-pattern-us-2026-12-21",
    "title": "The Patterns That Pattern Us",
    "scheduledAt": "2026-12-21T22:55:00-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "\"The Patterns That Pattern Us\": a 4-ft steel double helix of laser-cut ambigrams, designed in 2008.\n\nBodies are made of genes, and patterned by them. Our souls are patterned by our memes. MEME or SOUL from one side; GENE or BODY from the other, like DNA base pairs.\n\nAnother layer: read three rungs at a time, in triplet codons like DNA, the ambigrams spell the formula of a helix: xt=cost,yt=sint,zt=t. A helix built from a message spelling the equation of a helix.\n\nThe full story, with an interactive 3D viewer you can turn yourself to watch one word become another:\n\nhttps://tjm.art/blog/the-patterns-that-pattern-us/\n\n₿ preferred",
    "imageUrl": "https://img.tjm.art/blog/the-patterns-that-pattern-us/social.jpg"
  },
  {
    "id": "backfill-travel-guitar-sketch-v2-2026-12-22",
    "title": "Travel Guitar Sketch updated cut",
    "scheduledAt": "2026-12-22T00:31:53-08:00",
    "backfill": true,
    "productUrl": "",
    "text": "Updated cut of Travel Guitar Sketch, with cleaner smoke-mask transitions and a softer, steadier cymatic background. Played on my tiny Washburn Backpacker travel guitar, with my painting Hope, the Vermillion Aurora coming alive on the wall behind me. https://tjm.art/blog/travel-guitar-sketch/\n\nhttps://img.tjm.art/blog/travel-guitar-sketch/travel_guitar_sketch_smoke_mask_v2.mp4",
    "imageUrl": ""
  }

];

// Keep the already-delivered connection test stable so its Durable Object receipt remains readable.
export const testPost = {
  id: 'connection-test-2026-10-03',
  text: "Warszawska Syrenka — Warsaw's protector, with hussar wings and a Bitcoin shield. Watercolor pastel, created for the Bitcoin Film Festival in Warsaw, 2026.\\n\\nFirst test post from my website to Nostr. — TJ Murphy\\n\\nhttps://vermillionaurora.com/paintings/warszawska-syrenka/?utm_source=nostr&utm_medium=social&utm_campaign=connection_test",
  imageUrl: 'https://vermillionaurora.com/gallery-images/warszawska-syrenka.jpeg'
};
