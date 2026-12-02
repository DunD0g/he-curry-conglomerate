export interface MemberPublic {
  id: string;
  name: string;
  shortName: string;
  nickname: string;
  avatarEmoji: string;
  avatarImage: string | null;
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

export interface CommentRecord {
  id: string;
  restaurantId: string;
  memberId: string;
  body: string;
  reactions: Record<string, string[]>; // emoji -> memberIds
  createdAt: string;
}

export interface PhotoRecord {
  id: string;
  restaurantId: string;
  memberId: string;
  dataUrl: string;
  caption: string | null;
  kind: "group" | "food" | "evidence";
  createdAt: string;
}

export interface DishRecord {
  id: string;
  restaurantId: string;
  memberId: string;
  dishName: string;
  verdict: "must_order" | "solid" | "skip";
  note: string | null;
  createdAt: string;
}

export type RsvpStatus = "in" | "maybe" | "out";

export interface ConclavePlan {
  id: string;
  restaurantId: string | null;
  eventDate: string;
  eventTime: string;
  preDrinksNote: string | null;
  rsvps: Record<string, RsvpStatus>;
  venueVotes: Record<string, string>; // memberId -> restaurantId
}

export interface PredictionRecord {
  id: string;
  restaurantId: string;
  memberId: string;
  predictedScore: number;
  predictedPrice: number;
  predictedWipes: boolean;
  predictedZeroOverFour: boolean;
  updatedAt: string;
}

export type TribunalVote = "guilty" | "fair";

export interface TribunalRecord {
  ballotId: string;
  restaurantId: string;
  accusedMemberId: string;
  flaggedByMemberId: string;
  reason: string;
  votes: Record<string, TribunalVote>; // jurorMemberId -> "guilty" | "fair"
  createdAt: string;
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
  comments: CommentRecord[];
  photos: PhotoRecord[];
  dishes: DishRecord[];
  predictions: PredictionRecord[];
  tribunals: TribunalRecord[];
  upvoteMemberIds: string[];
  upvoteCount: number;
  boostMemberIds: string[];
  boostCount: number;
  queuePower: number;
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
  conclave: ConclavePlan | null;
}
