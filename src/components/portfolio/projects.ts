export type Category = "Backend" | "Full-stack" | "AI / ML";

export interface Project {
  title: string;
  summary: string;
  description: string;
  tech: string[];
  categories: Category[];
  code?: string;
  live?: string;
  featured?: boolean;
}

export const projects: Project[] = [
  {
    title: "QueueCTL",
    summary: "Background job queue with a CLI",
    description:
      "A command-line job queue in Node.js, persisted in SQLite. Runs multiple workers, retries failed jobs with exponential backoff, moves jobs that keep failing to a dead-letter queue, and recovers from crashes, with audit logging.",
    tech: ["Node.js", "SQLite", "Commander.js"],
    categories: ["Backend"],
    code: "https://github.com/codefundamentals1/QueueCTL",
    featured: true,
  },
  {
    title: "RadMac",
    summary: "Music streaming web app",
    description:
      "Upload audio, have it processed with FFmpeg, and stream it back. Includes search, playlists and favourites.",
    tech: ["React", "Node.js", "MongoDB", "FFmpeg"],
    categories: ["Full-stack"],
    code: "https://github.com/abhijay-7/RadMac",
  },
  {
    title: "ExploreMate",
    summary: "AI itinerary planner",
    description:
      "Generates personalised travel itineraries from a user's preferences using the Cohere API. React front end, Express backend.",
    tech: ["React", "Express", "Cohere API"],
    categories: ["Full-stack", "AI / ML"],
    code: "https://github.com/codefundamentals1/Exploremate_Ai_Itenenraryplanner",
    live: "https://exploremate-ai-itenenraryplanner.vercel.app",
  },
  {
    title: "E-commerce app",
    summary: "MERN store, split into services",
    description:
      "Product catalogue, cart, checkout and order tracking. REST APIs in Express and MongoDB with JWT authentication, and a React front end.",
    tech: ["React", "Express", "MongoDB", "JWT"],
    categories: ["Full-stack", "Backend"],
    code: "https://github.com/codefundamentals1/E_com_App",
  },
  {
    title: "Flight booking system",
    summary: "SQL-first backend",
    description:
      "A relational schema for flights, passengers, bookings and payments, with the SQL for seat allocation, availability checks, fare calculation and passenger history.",
    tech: ["SQL", "Express", "Schema design"],
    categories: ["Backend"],
  },
  {
    title: "Crop market analysis",
    summary: "Price forecasting",
    description:
      "Forecasts crop prices for the next 12 months from more than ten years of market data, using pandas and scikit-learn, and serves predictions through a Python API.",
    tech: ["Python", "pandas", "scikit-learn"],
    categories: ["AI / ML"],
    code: "https://github.com/codefundamentals1/Crop_Market_Analysis",
  },
];
