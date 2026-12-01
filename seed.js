/* Starter products, used only the first time the server runs (when data/db.json does not exist yet).
   After that, manage everything from the admin page. */
module.exports = [
  { name: 'Thyme honey', local: 'Zaatar · Azoukenni', category: 'honey', intensity: 5,
    description: 'The signature honey of the western High Atlas. Dark amber, strongly aromatic, with a long herbal finish.',
    sizes: [{ label: '250 g', price: 140 }, { label: '500 g', price: 260 }, { label: '1 kg', price: 480 }] },
  { name: 'Daghmous honey', local: 'Euphorbia · Tikiwt', category: 'honey', intensity: 4,
    description: 'Made on the cactus-like euphorbia of the dry southern slopes. Famous for the peppery warmth it leaves in the throat.',
    sizes: [{ label: '250 g', price: 120 }, { label: '500 g', price: 220 }, { label: '1 kg', price: 400 }] },
  { name: 'Mountain herbs honey', local: 'Laâchoub · Multiflower', category: 'honey', intensity: 3,
    description: 'Thyme, rosemary, lavender and the other wild plants of the hills in one jar. Golden, floral and gentle.',
    sizes: [{ label: '250 g', price: 90 }, { label: '500 g', price: 170 }, { label: '1 kg', price: 300 }] },
  { name: 'Almond amlou', local: 'Amlou n louz · The classic', category: 'amlou', intensity: 4,
    description: 'Toasted almonds, culinary argan oil and our honey. The original Soussi recipe, silky and nutty.',
    sizes: [{ label: '250 g', price: 110 }, { label: '500 g', price: 200 }] },
  { name: 'Peanut amlou', local: 'Amlou n kawkaw · Everyday', category: 'amlou', intensity: 3,
    description: 'The same method with roasted peanuts. Rounder and lighter in price, for the family table every morning.',
    sizes: [{ label: '250 g', price: 60 }, { label: '500 g', price: 110 }] },
  { name: 'Two-nut amlou', local: 'Almond and peanut', category: 'amlou', intensity: 4,
    description: 'Half almonds, half peanuts, with a little extra honey. Sweet, thick and made for dipping.',
    sizes: [{ label: '250 g', price: 85 }, { label: '500 g', price: 160 }] }
];
