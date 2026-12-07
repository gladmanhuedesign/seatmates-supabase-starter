export type SeasonTicketInputs = {
  price: number;
  seats: number;
  games: number;
  gamesUsed: number;
  people: number;
  singleGamePrice?: number;
};

export const CALCULATOR_EXAMPLE: SeasonTicketInputs = {
  price: 8400, seats: 2, games: 81, gamesUsed: 70, people: 4, singleGamePrice: 45,
};

export function calculateSeasonTickets(input: SeasonTicketInputs) {
  const errors: Partial<Record<keyof SeasonTicketInputs, string>> = {};
  for (const key of ["price", "seats", "games", "gamesUsed", "people", "singleGamePrice"] as const) {
    const value = input[key];
    if (key === "singleGamePrice" && value === undefined) continue;
    if (value === undefined || !Number.isFinite(value) || value < 0) {
      errors[key] = "Enter a number of zero or more.";
    } else if (["seats", "games", "gamesUsed", "people"].includes(key)) {
      if (value === 0) errors[key] = "Enter at least 1.";
      else if (!Number.isInteger(value)) errors[key] = "Enter a whole number.";
    }
  }
  if (input.gamesUsed > input.games) errors.gamesUsed = "Games used cannot exceed home games.";
  if (Object.keys(errors).length) return { errors, results: null };
  const costPerUsedSeat = input.price / input.seats / input.gamesUsed;
  const difference = input.singleGamePrice === undefined ? null : costPerUsedSeat - input.singleGamePrice;
  return {
    errors,
    results: {
      costPerSeatPerGame: input.price / input.seats / input.games,
      costPerUsedGame: input.price / input.gamesUsed,
      sharePerPerson: input.price / input.people,
      gamesPerPerson: input.games / input.people,
      comparison: difference === null ? null : {
        outcome: difference < 0 ? "cheaper" : difference > 0 ? "more expensive" : "the same price",
        differencePerSeatPerGame: Math.abs(difference),
      },
    },
  };
}