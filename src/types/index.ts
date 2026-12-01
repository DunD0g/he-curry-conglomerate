export interface MemberPublic {
  id: string;
  name: string;
  shortName: string;
  nickname: string;
  avatarEmoji: string;
  isWoody: boolean;
  accentColor: string;
  hasPin: boolean;
  boostedRestaurantId: string | null;
}

export interface BallotRecord {
  id: string;
  restaurantId: string;
  memberId: string;
  ambience: number;
  price: number;
  pricePerPerson: number | null;
  priceManualOverride: boolean;
  service: number;
  starters: number;
  mains: number;
  popadoms: number;
  afterCare: number;
  hotWipesProvided: boolean | null;
  mintsProvided: boolean;
  afterCareNote: string | null;
  drinks: number;
  zeroBeerPrice: number | null;
  gingerBeerStatus: string | null;
  drinksNote: string | null;
  overallNotes: string | null;
  updatedAt?: string;
}

export interface RestaurantRecord {
  id: string;
  name: string;
  address: string;
  area: string;
  postcode: string;
  lat: number;
  lng: number;
  status: "visited" | "queued";
  visitDate: string | null;
  isByob: boolean;
  signatureDish: string | null;
  triviaFact: string | null;
  nominatedById: string | null;
  createdAt?: string;
}

export interface MemberScoreSummary {
  memberId: string;
  memberName: string;
  nickname: string;
  average: number;
}

export interface RestaurantWithStats extends RestaurantRecord {
  ballots: BallotRecord[];
  upvoteMemberIds: string[];
  upvoteCount: number;
  boostMemberIds: string[];
  boostCount: number;
  queuePower: number; // upvoteCount + boostCount * 3
  stats: {
    overallAverage: number | null;
    ballotsCast: number;
    totalCouncil: number;
    categoryAverages: {
      ambience: number | null;
      price: number | null;
      service: number | null;
      starters: number | null;
      mains: number | null;
      popadoms: number | null;
      afterCare: number | null;
      drinks: number | null;
    };
    avgPricePerPerson: number | null;
    avgZeroBeerPrice: number | null;
    pricePerPoint: number | null;
    noWipesViolations: number;
    hotWipesConfirmations: number;
    harshestCritic: MemberScoreSummary | null;
    mostGenerous: MemberScoreSummary | null;
    controversyScore: number;
    controversyLabel: string;
    memberScores: MemberScoreSummary[];
  };
}

export interface LoreEntryRecord {
  id: string;
  quote: string;
  category: "toast" | "loading" | "empty_state" | "reaction" | "decree";
  triggerTag:
    | "general"
    | "no_wipes"
    | "zero_beer"
    | "ginger_beer"
    | "high_score"
    | "boost_bar"
    | "woody";
  authorMemberId: string | null;
  enabled: boolean;
}

export interface AppBootstrapPayload {
  storageMode: "neon-postgres" | "local-vault";
  members: MemberPublic[];
  restaurants: RestaurantWithStats[];
  lore: LoreEntryRecord[];
}
