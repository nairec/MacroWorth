const COUNTRY_NAME_MAP: Record<string, string> = {
  "united states": "United States of America",
  "usa": "United States of America",
  "us": "United States of America",
  "united states of america": "United States of America",

  "united kingdom": "United Kingdom",
  "uk": "United Kingdom",
  "great britain": "United Kingdom",

  "south korea": "South Korea",
  "korea": "South Korea",
  "republic of korea": "South Korea",

  "russia": "Russian Federation",
  "russian federation": "Russian Federation",

  "czech republic": "Czechia",
  "czechia": "Czechia",

  "côte d'ivoire": "Côte d'Ivoire",
  "ivory coast": "Côte d'Ivoire",

  "north macedonia": "North Macedonia",
  "macedonia": "North Macedonia",

  "eswatini": "Eswatini",
  "swaziland": "Eswatini",

  "cape verde": "Cape Verde",

  "congo": "Republic of the Congo",
  "drc": "Democratic Republic of the Congo",
  "democratic republic of the congo": "Democratic Republic of the Congo",

  "myanmar": "Myanmar",
  "burma": "Myanmar",

  "timor-leste": "Timor-Leste",
  "east timor": "Timor-Leste",

  "netherlands": "Netherlands",
  "holland": "Netherlands",

  "taiwan": "Taiwan",

  "hong kong": "Hong Kong",

  "türkiye": "Turkey",
  "turkey": "Turkey",

  "viet nam": "Vietnam",
  "vietnam": "Vietnam",

  "uae": "United Arab Emirates",
  "united arab emirates": "United Arab Emirates",

  "germany": "Germany",
  "france": "France",
  "italy": "Italy",
  "spain": "Spain",
  "japan": "Japan",
  "china": "China",
  "india": "India",
  "brazil": "Brazil",
  "canada": "Canada",
  "australia": "Australia",
  "switzerland": "Switzerland",
  "sweden": "Sweden",
  "denmark": "Denmark",
  "norway": "Norway",
  "finland": "Finland",
  "austria": "Austria",
  "belgium": "Belgium",
  "ireland": "Ireland",
  "portugal": "Portugal",
  "greece": "Greece",
  "poland": "Poland",
  "hungary": "Hungary",
  "romania": "Romania",
  "bulgaria": "Bulgaria",
  "singapore": "Singapore",
  "malaysia": "Malaysia",
  "indonesia": "Indonesia",
  "thailand": "Thailand",
  "philippines": "Philippines",
  "new zealand": "New Zealand",
  "mexico": "Mexico",
  "argentina": "Argentina",
  "chile": "Chile",
  "colombia": "Colombia",
  "peru": "Peru",
  "south africa": "South Africa",
  "nigeria": "Nigeria",
  "kenya": "Kenya",
  "egypt": "Egypt",
  "saudi arabia": "Saudi Arabia",
  "qatar": "Qatar",
  "kuwait": "Kuwait",
  "israel": "Israel",
};

export function normalizeCountryName(name: string): string {
  const key = name.trim().toLowerCase();
  return COUNTRY_NAME_MAP[key] ?? name;
}
