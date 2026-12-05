import mountains from "../assets/mountains.jpg";
import road from "../assets/road.jpg";
import pool from "../assets/pool.jpg";
import sunsetPerson from "../assets/sunset-person.jpg";
import trainSunset from "../assets/train-sunset.jpg";
import hikers from "../assets/hikers.jpg";

const ACCESS_KEY = import.meta.env.VITE_UNSPLASH_KEY;

const imageCache = new Map();

const FALLBACK_IMAGES = [
  mountains,
  pool,
  road,
  sunsetPerson,
  trainSunset,
  hikers,
];

const pickFallbackImage = (destination = "") => {
  const lower = destination.toLowerCase();
  if (lower.includes("goa") || lower.includes("beach") || lower.includes("bali") || lower.includes("island")) {
    return pool;
  }
  if (lower.includes("manali") || lower.includes("leh") || lower.includes("mountain") || lower.includes("shimla") || lower.includes("ooty") || lower.includes("coorg")) {
    return mountains;
  }
  if (lower.includes("road") || lower.includes("jaipur") || lower.includes("udaipur")) {
    return road;
  }
  if (lower.includes("train") || lower.includes("europe") || lower.includes("kerala")) {
    return trainSunset;
  }

  let hash = 0;
  for (let i = 0; i < lower.length; i++) {
    hash = (hash * 31 + lower.charCodeAt(i)) % FALLBACK_IMAGES.length;
  }
  return FALLBACK_IMAGES[Math.abs(hash) % FALLBACK_IMAGES.length];
};

export const getDestinationImage = async (destination) => {
  const key = (destination || "").trim();
  if (!key) return FALLBACK_IMAGES[0];

  if (imageCache.has(key)) {
    return imageCache.get(key);
  }

  if (!ACCESS_KEY || ACCESS_KEY === "your_unsplash_access_key") {
    const fallback = pickFallbackImage(key);
    imageCache.set(key, fallback);
    return fallback;
  }

  try {
    const query = encodeURIComponent(`${key} landscape travel`);

    const res = await fetch(
      `https://api.unsplash.com/search/photos?query=${query}&per_page=1&orientation=landscape&client_id=${ACCESS_KEY}`
    );

    if (!res.ok) {
      throw new Error("Unsplash lookup failed");
    }

    const data = await res.json();
    const image = data.results?.[0]?.urls?.regular || pickFallbackImage(key);

    imageCache.set(key, image);
    return image;
  } catch {
    const fallback = pickFallbackImage(key);
    imageCache.set(key, fallback);
    return fallback;
  }
};
