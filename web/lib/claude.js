// Claude turns messy truck web pages (and schedule or menu images) into
// structured data. Every call is optional: without ANTHROPIC_API_KEY the
// pipeline falls back to simple heuristics.
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";

const MODEL = "claude-sonnet-5-5"; // Sonnet, not Opus: Soheil wants the cheaper model for all scraping

export const claudeEnabled = () => Boolean(process.env.ANTHROPIC_API_KEY);

let client = null;
function getClient() {
  if (!client) client = new Anthropic();
  return client;
}

const MenuItem = z.object({
  item: z.string(),
  price: z.string().describe("As written, e.g. $12.00. Empty string if not shown."),
  section: z.string().describe("Menu section heading, or empty string"),
  vegan: z.boolean(),
  glutenFree: z.boolean(),
  popular: z.boolean().describe("True only if the page marks it popular, a favorite, signature or best seller"),
  image: z.string().describe("URL of this item's photo if one of the given image URLs clearly shows it, else empty string"),
});

const Stop = z.object({
  date: z.string().describe("YYYY-MM-DD. Use the current or next year so the date is closest to today."),
  startTime: z.string().describe("24h HH:MM, or empty string"),
  endTime: z.string().describe("24h HH:MM, or empty string"),
  place: z.string(),
  address: z.string().describe("Street address with city if shown, else empty string"),
});

// Practical facts a customer asks before walking over. Shared by the full profile and the facts-only pass.
const factFields = {
  priceRange: z.enum(["", "$", "$$", "$$$"]).describe("Typical price of one main dish: $ under $12, $$ $12 to $20, $$$ over $20. Empty if no prices are shown."),
  paymentTypes: z.array(z.string()).describe("Payment methods the page says they take, e.g. Cash, Card, Apple Pay, Venmo. Empty if not stated."),
  cateringOffered: z.boolean().describe("True if the page says they do catering, private events or bookings"),
  cateringEmail: z.string().describe("Email for catering or booking requests, else empty string"),
  cateringPhone: z.string().describe("Phone for catering or booking requests, else empty string"),
  cateringUrl: z.string().describe("Full URL of a catering or booking form/page, else empty string"),
  hasVeganOptions: z.boolean(),
  hasGlutenFreeOptions: z.boolean(),
};
const TruckFacts = z.object(factFields);

const TruckProfile = z.object({
  ...factFields,
  isFoodTruck: z.boolean().describe("True if this page is for a food truck, cart or mobile vendor"),
  name: z.string(),
  cuisines: z.array(z.string()).describe("1 to 3 short cuisine labels, e.g. Mexican, Korean, Sandwiches"),
  description: z.string().describe("One sentence, plain words"),
  phone: z.string(),
  email: z.string(),
  orderUrl: z.string(),
  menu: z.array(MenuItem).describe("Only items actually listed on the page"),
  stops: z.array(Stop).describe("Dated schedule entries written as text on the page, if any"),
  scheduleImageUrl: z.string().describe("URL of an image that looks like the truck's schedule or menu, or empty string"),
});

const ImageRead = z.object({
  menu: z.array(MenuItem),
  stops: z.array(Stop),
});

async function parse(content, schema, maxTokens = 16000) {
  const res = await getClient().beta.messages.parse({
    model: MODEL,
    max_tokens: maxTokens,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(schema) },
    messages: [{ role: "user", content }],
  });
  if (res.stop_reason === "refusal") throw new Error("Claude declined this page");
  return res.parsed_output;
}

const today = () => new Date().toISOString().slice(0, 10);

export async function extractProfile({ url, text, imageUrls = [] }) {
  const prompt = `Today is ${today()}. Below is the text of a web page for a Seattle-area food business (${url}).
Pull out the facts as structured data. Only use what the page says; leave fields empty when the page doesn't say.
Candidate image URLs on the page (pick one for scheduleImageUrl only if its name or context suggests a schedule or menu):
${imageUrls.slice(0, 30).join("\n") || "(none)"}

PAGE TEXT:
${text}`;
  return parse([{ type: "text", text: prompt }], TruckProfile);
}

export async function readScheduleImage(imageUrl, truckName) {
  const prompt = `Today is ${today()}. This image is from the website of ${truckName}, a food truck.
If it shows a schedule, list each dated stop. If it shows a menu, list the items with prices.
Return empty lists for anything the image doesn't show.`;
  return parse(
    [
      { type: "image", source: { type: "url", url: imageUrl } },
      { type: "text", text: prompt },
    ],
    ImageRead,
  );
}

const StopsOnly = z.object({ stops: z.array(Stop) });

/** Dated stops written as text on a truck's schedule or locations page. */
export async function extractStops({ name, url, text }) {
  const prompt = `Today is ${today()}. Below is text from ${url}, a page of ${name}, a Seattle-area food truck.
List each stop the page gives a specific date for. Skip weekly patterns with no dates
(the page may be old). Return an empty list if the page has no dated schedule.

PAGE TEXT:
${text}`;
  return (await parse([{ type: "text", text: prompt }], StopsOnly, 8000)).stops;
}

const Lineup = z.object({
  isLineup: z.boolean().describe("True only if the page lists which food trucks come on which dates"),
  venueName: z.string(),
  venueAddress: z.string().describe("Street address with city, or empty string"),
  entries: z.array(z.object({ truck: z.string().describe("The food truck's name as written"), date: Stop.shape.date, startTime: Stop.shape.startTime, endTime: Stop.shape.endTime })),
});

/** A venue's food truck lineup (brewery, market, office park): which truck comes when. */
export async function extractLineup({ url, text }) {
  const prompt = `Today is ${today()}. Below is text from ${url}. If it is a Seattle-area venue's food truck lineup
(a brewery, taproom, market or office park listing which food trucks come on which dates), return the venue and each
dated entry from today on. Otherwise set isLineup false and return no entries.

PAGE TEXT:
${text}`;
  return parse([{ type: "text", text: prompt }], Lineup, 8000);
}

const PhotoLabels = z.object({
  photos: z.array(z.object({
    index: z.number().int(),
    kind: z.enum(["food", "truck", "menu", "people", "place", "logo", "other"])
      .describe("food: dishes are the main subject. truck: the truck or cart. menu: a menu board or price list. people: staff or crowds. place: a venue or room. logo: a logo, flyer or graphic."),
  })),
});

/** Label what each photo shows, so food photos can lead. Images are numbered from 0 in order. */
export async function labelPhotos(name, urls) {
  const content = urls.flatMap((url, i) => [{ type: "text", text: `Image ${i}:` }, { type: "image", source: { type: "url", url } }]);
  content.push({ type: "text", text: `These photos are from ${name}, a food truck. Label what each one mainly shows.` });
  return (await parse(content, PhotoLabels, 2000)).photos;
}

const MenuRead = z.object({
  menu: z.array(MenuItem).describe("Only items actually listed, with prices as written"),
  priceRange: factFields.priceRange,
});

/** Menu items and price range from a truck's menu pages. */
export async function extractMenu({ name, text, imageUrls = [], images = [] }) {
  const prompt = `Below is text from the menu pages of ${name}, a Seattle-area food truck or its restaurant.
List the menu items with prices exactly as written. Leave fields empty when the page doesn't say.
Image URLs on these pages (use one for an item's image only if its file name or alt text clearly names that item):
${imageUrls.slice(0, 40).join("\n") || "(none)"}

PAGE TEXT:
${text}`;
  // Many trucks post their menu as a picture (a board or flyer): Claude reads those images directly.
  const pics = images.slice(0, 6).flatMap((url, i) => [{ type: "text", text: `Menu image ${i + 1}:` }, { type: "image", source: { type: "url", url } }]);
  return parse([...pics, { type: "text", text: prompt + (pics.length ? "\n\nAlso read the menu items and prices shown in the images above." : "") }], MenuRead, 12000);
}

const RatingPick = z.object({
  found: z.boolean().describe("True only if a result states a star rating and review count for this exact food truck"),
  rating: z.number().describe("Stars out of 5, e.g. 4.5"),
  reviews: z.number().int().describe("Number of reviews behind that rating"),
  url: z.string().describe("URL of the result that states it"),
});

/** A star rating for this truck quoted in search results (Yelp, Google, Tripadvisor...), or found: false. */
export async function pickRating({ name, results }) {
  const list = results.map((r, i) => `[${i}] ${r.url}\n${r.title}\n${r.content}`).join("\n\n");
  const prompt = `Search results about ${name}, a Seattle-area food truck. Does any result state its star rating and
number of reviews (from Yelp, Google, Tripadvisor or similar)? Only count ratings for this truck, not a restaurant
or another business with a similar name. Prefer Yelp, then Google.

${list}`;
  return parse([{ type: "text", text: prompt }], RatingPick, 1000);
}

// A fixed place the truck or its restaurant is at on a regular basis (not a one-off event).
const UsualSpot = z.object({
  place: z.string().describe("Name of the spot, e.g. the restaurant, brewery, lot or business, or empty string"),
  address: z.string().describe("Street address with city, exactly as the site gives it"),
  hours: z.string().describe("Regular days and hours there as written, e.g. Tue-Sat 11am-3pm, or empty string"),
});
const SiteInfo = z.object({
  ...factFields,
  usualSpots: z.array(UsualSpot).describe("Every regular public location the site lists (truck's usual parking spot, its restaurant or storefront locations). Leave out one-off events, catering, and mailing or office addresses."),
});

/** Facts plus regular locations from all of a truck's own pages, in one Claude call. */
export async function extractSiteInfo({ name, text }) {
  const prompt = `Below is text from the website of ${name}, a Seattle-area food truck.
Pull out only these facts. Use what the pages say; leave fields empty or false when they don't say.

PAGE TEXT:
${text}`;
  return parse([{ type: "text", text: prompt }], SiteInfo, 4000);
}

export async function extractFacts({ name, text }) {
  const prompt = `Below is text from the website of ${name}, a Seattle-area food truck.
Pull out only these facts. Use what the pages say; leave fields empty or false when they don't say.

PAGE TEXT:
${text}`;
  return parse([{ type: "text", text: prompt }], TruckFacts, 4000);
}

const PopularPick = z.object({
  picks: z.array(z.object({
    index: z.number().int().describe("Number of the menu item from the list"),
    mentions: z.number().int().describe("How many separate sources (pages or reviewers) praise or recommend it"),
    evidence: z.string().describe("A short phrase from the text that supports it"),
  })),
});

/**
 * Which menu items are popular, from an ordering page ("ordering") or from reviews and blogs ("reviews").
 * Returns menu indexes; only items in the given menu can be picked.
 */
export async function pickPopular({ name, menu, text, kind }) {
  const list = menu.map((m, i) => `${i}. ${m.item}`).join("\n");
  const rule = kind === "ordering"
    ? "This is the truck's online ordering page. Pick only items the page itself marks as popular, most ordered, best seller, featured or a favorite (for example under a \"Popular\" heading). Set mentions to 1. Pick nothing if the page marks nothing."
    : "These are reviews, articles and posts about the truck (not the truck's own words). Pick at most 3 dishes (not sauces, condiments or drinks) that people recommend or praise most often. Count separate sources, not repeats within one review. Only pick an item that at least 2 separate sources praise. Pick nothing if the text doesn't say.";
  const prompt = `${name} is a Seattle-area food truck. Its menu:\n${list}\n\n${rule}\nMatch dishes to the menu loosely (\"the birria\" matches \"Birria Tacos\").\n\nTEXT:\n${text}`;
  const out = await parse([{ type: "text", text: prompt }], PopularPick, 2000);
  const picks = out.picks.filter((p) => menu[p.index] && (kind === "ordering" || p.mentions >= 2));
  // a page that "features" most of the menu says nothing about what's popular
  return kind === "ordering" && picks.length > 4 ? [] : picks;
}
