const ISO: Record<string, string> = {
  Argentina: "AR", Australia: "AU", Austria: "AT", Bahamas: "BS", Belgium: "BE", Brazil: "BR", Canada: "CA", Chile: "CL",
  China: "CN", Colombia: "CO", Croatia: "HR", Cyprus: "CY", "Czech Republic": "CZ", Denmark: "DK", Egypt: "EG",
  "El Salvador": "SV", Estonia: "EE", Finland: "FI", France: "FR", Germany: "DE", "Great Britain": "GB", Greece: "GR",
  "Hong Kong": "HK", Hungary: "HU", India: "IN", Ireland: "IE", Israel: "IL", Italy: "IT", Japan: "JP", Lithuania: "LT",
  Luxembourg: "LU", Mexico: "MX", Netherlands: "NL", "New Zealand": "NZ", Norway: "NO", Paraguay: "PY", Peru: "PE",
  Philippines: "PH", Poland: "PL", Portugal: "PT", "Puerto Rico": "PR", Russia: "RU", Serbia: "RS", Slovakia: "SK",
  Slovenia: "SI", "South Africa": "ZA", Spain: "ES", Sweden: "SE", Switzerland: "CH", Turkey: "TR", Ukraine: "UA",
  Uruguay: "UY", USA: "US", Zimbabwe: "ZW",
};

/** Flag emoji for a country, or a globe. */
export const flag = (country: string) =>
  ISO[country] ? String.fromCodePoint(...[...ISO[country]].map((c) => 0x1f1a5 + c.charCodeAt(0))) : "🌐";
