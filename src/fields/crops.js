// Row crops. Heights, widths and spacings are typical values for the picture and for the free width between
// the rows; they are illustrative, not agronomic advice.
//
//   spacing  usual distance between rows, inRow: between plants (m)
//   stages   height and width (m) of a plant; posts: height of its supports where they are taller

export const STAGES = { young: 'Young', growing: 'Growing', mature: 'Mature' }

export const CROPS = {
  tomato: { label: 'Tomato', spacing: 1.2, inRow: 0.5, stages: { young: { height: 0.25, width: 0.25 }, growing: { height: 0.7, width: 0.45 }, mature: { height: 1.3, width: 0.6 } } },
  chilli: { label: 'Chilli', spacing: 0.9, inRow: 0.45, stages: { young: { height: 0.2, width: 0.2 }, growing: { height: 0.45, width: 0.4 }, mature: { height: 0.75, width: 0.55 } } },
  brinjal: { label: 'Brinjal', spacing: 0.9, inRow: 0.6, stages: { young: { height: 0.2, width: 0.25 }, growing: { height: 0.5, width: 0.45 }, mature: { height: 0.9, width: 0.7 } } },
  dragonFruit: { label: 'Dragon fruit', spacing: 3, inRow: 2.4, stages: { young: { height: 0.9, width: 0.35, posts: 1.4 }, growing: { height: 1.5, width: 0.8 }, mature: { height: 1.6, width: 1.3 } } },
}
