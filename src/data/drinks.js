// Vite serves everything inside "public" from the root of your site,
// so we don't write "public" in the image path.
const imagePath = (fileName) => `${import.meta.env.BASE_URL}drinks/${fileName}`;

// Prices are in RM. Write numbers only, without "RM".
// null means that option isn't available.
export const drinks = [
  {
    id: "americano",
    name: "just american-o",
    description: "Espresso & special water",
    price: { hot: 6, cold: 7 },
    image: imagePath("americano.png"),
  },
  {
    id: "banana-latte",
    name: "BANANA! latte",
    description: "Espresso, milk & lots of banana",
    price: { hot: null, cold: 16 },
    image: imagePath("banana-latte.png"),
  },
  {
    id: "banana-matcha",
    name: "banana matcha",
    description: "Matcha, milk & banana",
    price: { hot: null, cold: 16 },
    image: imagePath("banana-matcha.png"),
  },
  {
    id: "brulee-matcha",
    name: "matcha brew-leh",
    description: "Matcha, milk & special cream top",
    price: { hot: null, cold: 16 },
    image: imagePath("brulee-matcha.png"),
  },
  {
    id: "bythebeach",
    name: "by the beach",
    description: "Lime juice, blue curaçao, soda & lemon",
    price: { hot: null, cold: 11 },
    image: imagePath("bythebeach.png"),
  },
  {
    id: "coffeematcha-latte",
    name: "\"matcha latte\"",
    description: "Espresso, milk & matcha",
    price: { hot: null, cold: 16 },
    image: imagePath("coffeematcha-latte.png"),
  },
  {
    id: "iced-latte",
    name: "the classic latte",
    description: "Espresso & milk",
    price: { hot: 10, cold: 12 },
    image: imagePath("iced-latte.png"),
  },
  {
    id: "matcha-latte",
    name: "matcha latte (real)",
    description: "Matcha & milk",
    price: { hot: 12, cold: 14 },
    image: imagePath("matcha-latte.png"),
  },
  {
    id: "strawberry-matcha",
    name: "pinkachu",
    description: "Matcha, milk & strawberry",
    price: { hot: null, cold: 16 },
    image: imagePath("strawberry-matcha.png"),
  },
  {
    id: "sunburnt",
    name: "sunburnt",
    description: "Strawberry syrup, raspberry tea, soda & lime juice",
    price: { hot: null, cold: 11 },
    image: imagePath("sunburnt.png"),
  },
];