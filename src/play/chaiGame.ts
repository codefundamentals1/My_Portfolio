export type ChaiRecipe = "regular" | "ginger" | "masala";
export type ServingVessel = "glass" | "kulhad";
export type ChaiPhase =
  | "prep"
  | "simmering"
  | "boiling"
  | "overflowed"
  | "readyToStrain"
  | "strained"
  | "served";

export type IngredientId = "water" | "milk" | "tea" | "sugar" | "ginger" | "masala";

export type ChaiOrder = {
  id: number;
  recipe: ChaiRecipe;
  vessel: ServingVessel;
  price: number;
  customerName: string;
};

export type ChaiState = {
  order: ChaiOrder;
  panOnStove: boolean;
  ingredients: {
    water: boolean;
    milk: boolean;
    tea: boolean;
    sugar: boolean;
    ginger: boolean;
    masala: boolean;
  };
  burnerOn: boolean;
  temperature: number; // 0 to 120; 80-99 = rich boil ready, >= 108 = overflow
  boilProgress: number; // 0 to 100
  brewSeconds: number; // manual cook clock while burner is ON (ready at 3.0s, overflow at ~7.2s)
  stirCount: number;
  phase: ChaiPhase;
  strainedInto: ServingVessel | null;
  cupsSold: number;
  earnings: number;
  paidOrderIds: number[];
  message: string;
  lastError: string | null;
  pourEffect: IngredientId | null;
  pourKey: number;
  qualityNote: string | null;
};

export const RECIPE_META: Record<
  ChaiRecipe,
  { label: string; price: number; requires: IngredientId[]; hint: string }
> = {
  regular: {
    label: "Regular Chai",
    price: 15,
    requires: ["water", "milk", "tea", "sugar"],
    hint: "Water + Milk + Tea + Sugar",
  },
  ginger: {
    label: "Adrak Chai",
    price: 20,
    requires: ["water", "milk", "tea", "sugar", "ginger"],
    hint: "Base + Crushed Ginger",
  },
  masala: {
    label: "Masala Chai",
    price: 25,
    requires: ["water", "milk", "tea", "sugar", "masala"],
    hint: "Base + Garam Masala",
  },
};

const CUSTOMER_NAMES = ["Rohan", "Meera", "Kabir", "Ananya", "Vikram", "Diya"];
const RECIPES: ChaiRecipe[] = ["regular", "ginger", "masala"];
const VESSELS: ServingVessel[] = ["glass", "kulhad"];

export function createOrder(orderId: number, recipeIndex?: number): ChaiOrder {
  const recipe = RECIPES[(recipeIndex ?? orderId - 1) % RECIPES.length];
  const vessel = VESSELS[(orderId - 1) % VESSELS.length];
  return {
    id: orderId,
    recipe,
    vessel,
    price: RECIPE_META[recipe].price,
    customerName: CUSTOMER_NAMES[(orderId - 1) % CUSTOMER_NAMES.length],
  };
}

function emptyIngredients() {
  return {
    water: false,
    milk: false,
    tea: false,
    sugar: false,
    ginger: false,
    masala: false,
  };
}

export const BREW_READY_SECONDS = 3.0;
export const BREW_OVERFLOW_SECONDS = 9.0;

export function createChaiState(): ChaiState {
  const order = createOrder(1, 0);
  return {
    order,
    panOnStove: false,
    ingredients: emptyIngredients(),
    burnerOn: false,
    temperature: 22,
    boilProgress: 0,
    brewSeconds: 0,
    stirCount: 0,
    phase: "prep",
    strainedInto: null,
    cupsSold: 0,
    earnings: 0,
    paidOrderIds: [],
    message: `Place the saucepan on the stove for ${order.customerName}'s ${RECIPE_META[order.recipe].label}.`,
    lastError: null,
    pourEffect: null,
    pourKey: 0,
    qualityNote: null,
  };
}

export function hasBaseIngredients(state: ChaiState): boolean {
  const { water, milk, tea, sugar } = state.ingredients;
  return water && milk && tea && sugar;
}

export function isRecipeExact(state: ChaiState): boolean {
  const required = RECIPE_META[state.order.recipe].requires;
  const allKeys: IngredientId[] = ["water", "milk", "tea", "sugar", "ginger", "masala"];
  return allKeys.every((key) => state.ingredients[key] === required.includes(key));
}

export function placePan(state: ChaiState): ChaiState {
  if (state.phase === "overflowed") {
    return { ...state, lastError: "Clean the spilled chai first.", message: "Clean the stove spill before starting a new batch." };
  }
  if (state.panOnStove) return state;
  return {
    ...state,
    panOnStove: true,
    lastError: null,
    message: "Add water, milk, tea leaves, sugar, and any requested spice.",
  };
}

export function addIngredient(state: ChaiState, id: IngredientId): ChaiState {
  if (state.phase === "overflowed") {
    return { ...state, lastError: "Clean the spill first.", message: "Tap Clean / New batch to recover from the overflow." };
  }
  if (state.phase === "strained" || state.phase === "served") {
    return { ...state, lastError: "Chai is already strained.", message: "Serve the cup to the customer." };
  }
  if (!state.panOnStove) {
    return { ...state, lastError: "Place the saucepan on the stove first.", message: "Tap the saucepan to place it on the stove." };
  }
  if (state.ingredients[id]) {
    return { ...state, lastError: `${id} is already in the pan.`, message: `${capitalize(id)} is already added.` };
  }
  const ingredients = { ...state.ingredients, [id]: true };
  const next: ChaiState = {
    ...state,
    ingredients,
    lastError: null,
    pourEffect: id,
    pourKey: state.pourKey + 1,
    message: state.burnerOn
      ? `Added ${id}! Keep an eye on the rising boil.`
      : `Added ${id}.`,
  };
  if (!state.burnerOn && hasBaseIngredients(next)) {
    const needsSpice = RECIPE_META[next.order.recipe].requires.find((k) => !next.ingredients[k]);
    next.message = needsSpice
      ? `Base ready! Add ${needsSpice} for ${RECIPE_META[next.order.recipe].label}.`
      : "Everything is in the pan. Turn on the stove to brew!";
  }
  return next;
}

export function toggleBurner(state: ChaiState): ChaiState {
  if (state.phase === "overflowed") {
    return { ...state, burnerOn: false, lastError: "Clean the spill first.", message: "Clean the spilled chai to reset the pan." };
  }
  if (!state.panOnStove) {
    return { ...state, lastError: "Put the saucepan on the stove first.", message: "Place the saucepan on the burner before lighting it." };
  }
  if (!state.burnerOn) {
    if (!state.ingredients.water && !state.ingredients.milk) {
      return { ...state, lastError: "Add water or milk before lighting the flame.", message: "Pour water and milk first so the pan does not scorch." };
    }
    return {
      ...state,
      burnerOn: true,
      phase: state.phase === "prep" ? "simmering" : state.phase,
      lastError: null,
      message: "Flame is on! Stir the chai and turn it off once it reaches a rich boil.",
    };
  }
  // Turning flame off manually
  if (hasBaseIngredients(state) && (state.brewSeconds >= BREW_READY_SECONDS || (state.boilProgress >= 70 && state.temperature >= 72))) {
    return {
      ...state,
      burnerOn: false,
      phase: "readyToStrain",
      lastError: null,
      message: `Perfect brew! Pick the ${state.order.vessel} or lift the saucepan to strain.`,
    };
  }
  return {
    ...state,
    burnerOn: false,
    phase: state.phase === "strained" || state.phase === "served" ? state.phase : "prep",
    lastError: null,
    message: "Flame turned off.",
  };
}

export function stirChai(state: ChaiState): ChaiState {
  if (!state.panOnStove || state.phase === "overflowed" || state.phase === "strained" || state.phase === "served") {
    return { ...state, lastError: "Nothing to stir right now." };
  }
  const cooledTemp = Math.max(22, state.temperature - 9);
  const calmedSeconds = state.burnerOn ? Math.max(0, Math.min(BREW_READY_SECONDS + 0.5, state.brewSeconds - 0.8)) : state.brewSeconds;
  const progressBoost = state.burnerOn && hasBaseIngredients(state) ? 14 : 0;
  const boilProgress = Math.min(100, state.boilProgress + progressBoost);
  return {
    ...state,
    temperature: cooledTemp,
    brewSeconds: calmedSeconds,
    boilProgress,
    stirCount: state.stirCount + 1,
    lastError: null,
    message: state.burnerOn
      ? "Nice stir — heat calmed down and flavor deepened!"
      : "Stirred the chai gently.",
  };
}

export function tickChai(state: ChaiState, dtSeconds: number): ChaiState {
  if (state.phase === "overflowed" || state.phase === "strained" || state.phase === "served") {
    return state;
  }
  const dt = Math.max(0, Math.min(dtSeconds, 0.25));
  if (state.burnerOn && state.panOnStove) {
    const brewSeconds = state.brewSeconds + dt;
    // Calibrated so chai hits bubbling ready at 3.0s, overflows after ~7.4s (generous manual control window!)
    const heatRate = brewSeconds <= BREW_READY_SECONDS ? 19.5 : 8.2;
    const temperature = Math.min(120, state.temperature + heatRate * dt);
    const boilGain = hasBaseIngredients(state) ? 35 * dt : 8 * dt;
    const boilProgress = Math.min(100, state.boilProgress + boilGain);
    if (brewSeconds >= BREW_OVERFLOW_SECONDS || temperature >= 108) {
      return {
        ...state,
        burnerOn: false,
        temperature: 108,
        boilProgress,
        brewSeconds,
        phase: "overflowed",
        lastError: "Chai boiled over!",
        message: "Oops! The chai overflowed. Tap the spill to wipe & retry.",
      };
    }
    const isReady = hasBaseIngredients(state) && brewSeconds >= BREW_READY_SECONDS;
    const phase: ChaiPhase = isReady || temperature >= 72 ? "boiling" : "simmering";
    const remaining = Math.max(0, Math.ceil(BREW_READY_SECONDS - brewSeconds));
    const readyHint = isReady
      ? "Ready! Turn off the stove knob now before it boils over."
      : hasBaseIngredients(state)
        ? `Brewing… ready in ${remaining}s.`
        : "Simmering — add water, milk, tea & sugar!";
    return {
      ...state,
      temperature,
      boilProgress,
      brewSeconds,
      phase,
      message: readyHint,
    };
  }

  // Cool slowly when burner is off
  if (state.temperature > 24) {
    return { ...state, temperature: Math.max(24, state.temperature - 5.5 * dt) };
  }
  return state;
}

export function strainChai(state: ChaiState, vessel: ServingVessel): ChaiState {
  if (state.phase === "overflowed") {
    return { ...state, lastError: "Clean the spilled chai first." };
  }
  if (state.burnerOn) {
    return { ...state, lastError: "Turn off the stove before straining!", message: "Switch off the burner first so you don't burn yourself." };
  }
  if (state.phase === "strained" || state.phase === "served") {
    return { ...state, lastError: "Chai is already strained." };
  }
  if (state.phase !== "readyToStrain") {
    return {
      ...state,
      lastError: "Brew the chai until it's bubbling and turn off the flame first.",
      message: "Finish adding the base ingredients and boil before straining.",
    };
  }
  return {
    ...state,
    phase: "strained",
    strainedInto: vessel,
    lastError: null,
    message: `Strained into a ${vessel}! Tap the filled ${vessel} to hand it to ${state.order.customerName}.`,
  };
}

export function serveChai(state: ChaiState): ChaiState {
  if (state.phase !== "strained" || !state.strainedInto) {
    return { ...state, lastError: "Strain the ready chai into a cup first." };
  }
  if (state.paidOrderIds.includes(state.order.id)) {
    return { ...state, lastError: "Order already paid." };
  }
  const exactRecipe = isRecipeExact(state);
  const rightVessel = state.strainedInto === state.order.vessel;
  const basePrice = RECIPE_META[state.order.recipe].price;
  const penalty = (!exactRecipe ? 5 : 0) + (!rightVessel ? 2 : 0);
  const payout = Math.max(8, basePrice - penalty);
  const qualityNote = exactRecipe && rightVessel
    ? `Spot-on ${RECIPE_META[state.order.recipe].label}! +₹${payout}`
    : !exactRecipe && !rightVessel
      ? `Different spice & cup — earned ₹${payout}`
      : !exactRecipe
        ? `Missing or extra spice — earned ₹${payout}`
        : `Served in ${state.strainedInto} instead of ${state.order.vessel} — earned ₹${payout}`;

  return {
    ...state,
    phase: "served",
    cupsSold: state.cupsSold + 1,
    earnings: state.earnings + payout,
    paidOrderIds: [...state.paidOrderIds, state.order.id],
    lastError: null,
    qualityNote,
    message: `${state.order.customerName} loves it! ${qualityNote}`,
  };
}

export function nextCustomer(state: ChaiState): ChaiState {
  const nextOrder = createOrder(state.order.id + 1);
  return {
    ...state,
    order: nextOrder,
    panOnStove: false,
    ingredients: emptyIngredients(),
    burnerOn: false,
    temperature: 22,
    boilProgress: 0,
    brewSeconds: 0,
    stirCount: 0,
    phase: "prep",
    strainedInto: null,
    lastError: null,
    pourEffect: null,
    qualityNote: null,
    message: `New order: ${nextOrder.customerName} wants ${RECIPE_META[nextOrder.recipe].label} in a ${nextOrder.vessel}.`,
  };
}

export function cleanOverflow(state: ChaiState): ChaiState {
  return {
    ...state,
    panOnStove: true,
    ingredients: emptyIngredients(),
    burnerOn: false,
    temperature: 22,
    boilProgress: 0,
    brewSeconds: 0,
    stirCount: 0,
    phase: "prep",
    strainedInto: null,
    lastError: null,
    pourEffect: null,
    qualityNote: null,
    message: `Stove wiped clean! Start a fresh ${RECIPE_META[state.order.recipe].label}.`,
  };
}

export function resetChaiGame(): ChaiState {
  return createChaiState();
}

export function chaiLiquidLevel(state: ChaiState): number {
  if (!state.panOnStove) return 0;
  let lvl = 0;
  if (state.ingredients.water) lvl += 36;
  if (state.ingredients.milk) lvl += 34;
  if (state.ingredients.tea) lvl += 6;
  if (state.ingredients.sugar) lvl += 3;
  if (state.ingredients.ginger) lvl += 3;
  if (state.ingredients.masala) lvl += 3;
  if (state.burnerOn && state.temperature >= 72) {
    lvl += Math.min(28, (state.temperature - 72) * 0.8);
  }
  return Math.min(108, lvl);
}

export function chaiLiquidColor(state: ChaiState): string {
  const { water, milk, tea, ginger, masala } = state.ingredients;
  if (!water && !milk) return "transparent";
  if (water && !milk && !tea) return "#9bd3e6";
  if (milk && !tea) return "#f7efe0";
  if (tea && !milk) return "#6b3214";
  // Mouth-watering warm caramel-amber milk tea color as boilProgress deepens
  const t = Math.min(1, state.boilProgress / 100);
  const spiceShift = masala ? -18 : ginger ? -8 : 0;
  const r = Math.round(240 - t * 38 + spiceShift * 0.3);
  const g = Math.round(204 - t * 76 + spiceShift * 0.7);
  const b = Math.round(156 - t * 98 + spiceShift * 0.8);
  return `rgb(${Math.max(122, r)}, ${Math.max(76, g)}, ${Math.max(32, b)})`;
}

export function getNextStepHint(state: ChaiState): string {
  if (state.phase === "overflowed") return "clean";
  if (state.phase === "served") return "next";
  if (state.phase === "strained") return "serve";
  if (state.phase === "readyToStrain") return "strain";
  if (!state.panOnStove) return "pan";
  const req = RECIPE_META[state.order.recipe].requires;
  for (const key of req) {
    if (!state.ingredients[key]) return key;
  }
  if (!state.burnerOn) return "burner";
  if (state.brewSeconds >= BREW_READY_SECONDS || (state.temperature >= 74 && state.boilProgress >= 70)) return "burner";
  return "stir";
}

function capitalize(word: string) {
  return word.charAt(0).toUpperCase() + word.slice(1);
}
